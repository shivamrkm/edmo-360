from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.core.database import get_db
from app.core.security import require_marketing
from app.models.models import (
    Brief, Campaign, CampaignOption, Asset, User,
    CampaignStatus, AssetType, AssetStatus,
)
from app.schemas.schemas import (
    CampaignOut, CampaignSummaryOut, UpdateOptionRequest, CampaignOptionOut, AssetOut,
)
from app.services import audit_service, text_generator
from app.services.checks_service import validate_asset
import asyncio

router = APIRouter(prefix="/api/campaigns", tags=["campaigns"])


def _enrich_campaign(campaign: Campaign) -> CampaignOut:
    selected = [o for o in campaign.options if o.selected]
    total_budget = sum(o.budget for o in selected)
    total_est = sum(o.estimated_registrations for o in selected)
    assets_out = []
    for a in campaign.assets:
        channel = a.option.channel if a.option else None
        violations = validate_asset(a.asset_type.value, channel, a.content)
        assets_out.append(
            AssetOut(
                **{k: getattr(a, k) for k in AssetOut.model_fields if hasattr(a, k)},
                violations=violations,
            )
        )
    return CampaignOut(
        id=campaign.id,
        brief_id=campaign.brief_id,
        status=campaign.status,
        created_at=campaign.created_at,
        launched_at=campaign.launched_at,
        brief=campaign.brief,
        options=[CampaignOptionOut.model_validate(o) for o in campaign.options],
        assets=assets_out,
        total_selected_budget=total_budget,
        total_estimated_registrations=total_est,
    )


def _load_campaign(db: Session, campaign_id: str, user_id: str) -> Campaign:
    campaign = (
        db.query(Campaign)
        .options(
            joinedload(Campaign.brief),
            joinedload(Campaign.options),
            joinedload(Campaign.assets).joinedload(Asset.option),
        )
        .join(Brief)
        .filter(Campaign.id == campaign_id, Brief.user_id == user_id)
        .first()
    )
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return campaign


@router.post("/from-brief/{brief_id}", response_model=CampaignOut, status_code=201)
def create_campaign_from_brief(
    brief_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    brief = db.query(Brief).filter(Brief.id == brief_id, Brief.user_id == current_user.id).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found")

    generator = text_generator.get_generator()
    brief_dict = {
        "event_type": brief.event_type,
        "program": brief.program,
        "title": brief.title,
        "event_date": brief.event_date,
        "audience": brief.audience,
        "registration_goal": brief.registration_goal,
        "paid_budget": brief.paid_budget,
    }

    options_data = asyncio.run(generator.generate_campaign_options(brief_dict))

    campaign = Campaign(brief_id=brief.id, status=CampaignStatus.recommendations_ready)
    db.add(campaign)
    db.flush()

    for opt in options_data:
        db.add(CampaignOption(campaign_id=campaign.id, **opt))

    db.commit()
    audit_service.log(db, current_user.id, "create_campaign", "campaign", campaign.id, {"brief_id": brief_id})
    return _enrich_campaign(_load_campaign(db, campaign.id, current_user.id))


@router.get("", response_model=list[CampaignSummaryOut])
def list_campaigns(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    campaigns = (
        db.query(Campaign)
        .options(joinedload(Campaign.brief))
        .join(Brief)
        .filter(Brief.user_id == current_user.id)
        .order_by(Campaign.created_at.desc())
        .all()
    )
    return [CampaignSummaryOut.model_validate(c) for c in campaigns]


@router.get("/{campaign_id}", response_model=CampaignOut)
def get_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    return _enrich_campaign(_load_campaign(db, campaign_id, current_user.id))


@router.patch("/{campaign_id}/options/{option_id}", response_model=CampaignOptionOut)
def update_option(
    campaign_id: str,
    option_id: str,
    data: UpdateOptionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    _load_campaign(db, campaign_id, current_user.id)
    option = db.query(CampaignOption).filter(
        CampaignOption.id == option_id, CampaignOption.campaign_id == campaign_id
    ).first()
    if not option:
        raise HTTPException(status_code=404, detail="Option not found")

    if data.budget is not None:
        option.budget = data.budget
        if option.cost_per_registration > 0:
            option.estimated_registrations = int(data.budget / option.cost_per_registration)
        audit_service.log(db, current_user.id, "edit_option_budget", "campaign_option", option_id, {"budget": data.budget})

    if data.selected is not None:
        option.selected = data.selected
        audit_service.log(db, current_user.id, "toggle_option", "campaign_option", option_id, {"selected": data.selected})

    db.commit()
    db.refresh(option)
    return CampaignOptionOut.model_validate(option)


@router.post("/{campaign_id}/approve-recommendations", response_model=CampaignOut)
def approve_recommendations(
    campaign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    campaign = _load_campaign(db, campaign_id, current_user.id)
    selected = [o for o in campaign.options if o.selected]
    if not selected:
        raise HTTPException(status_code=400, detail="Select at least one channel before approving")

    campaign.status = CampaignStatus.recommendations_approved
    db.commit()
    audit_service.log(
        db, current_user.id, "approve_recommendations", "campaign", campaign_id,
        {"channels": [o.channel for o in selected]}
    )
    return _enrich_campaign(_load_campaign(db, campaign_id, current_user.id))


@router.post("/{campaign_id}/generate-drafts", response_model=CampaignOut)
def generate_drafts(
    campaign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    campaign = _load_campaign(db, campaign_id, current_user.id)
    if campaign.status not in (
        CampaignStatus.recommendations_approved,
        CampaignStatus.drafts_ready,
    ):
        raise HTTPException(status_code=400, detail="Approve recommendations first")

    db.query(Asset).filter(Asset.campaign_id == campaign_id).delete()
    db.flush()

    generator = text_generator.get_generator()
    brief = campaign.brief
    brief_dict = {
        "event_type": brief.event_type,
        "program": brief.program,
        "title": brief.title,
        "event_date": brief.event_date,
        "audience": brief.audience,
        "registration_goal": brief.registration_goal,
        "paid_budget": brief.paid_budget,
    }

    selected_options = [o for o in campaign.options if o.selected]

    for option in selected_options:
        opt_dict = {
            "channel": option.channel,
            "audience_description": option.audience_description,
            "budget": option.budget,
        }
        content = asyncio.run(generator.generate_ad_copy(option.channel, brief_dict, opt_dict))
        db.add(Asset(
            campaign_id=campaign_id,
            campaign_option_id=option.id,
            asset_type=AssetType.ad_copy,
            content=content,
            status=AssetStatus.pending,
        ))

    lp_content = asyncio.run(generator.generate_landing_page(brief_dict))
    db.add(Asset(
        campaign_id=campaign_id,
        asset_type=AssetType.landing_page,
        content=lp_content,
        status=AssetStatus.pending,
    ))

    rf_content = asyncio.run(generator.generate_registration_form(brief_dict))
    db.add(Asset(
        campaign_id=campaign_id,
        asset_type=AssetType.registration_form,
        content=rf_content,
        status=AssetStatus.pending,
    ))

    campaign.status = CampaignStatus.drafts_ready
    db.commit()
    audit_service.log(db, current_user.id, "generate_drafts", "campaign", campaign_id)
    return _enrich_campaign(_load_campaign(db, campaign_id, current_user.id))


@router.post("/{campaign_id}/launch", response_model=CampaignOut)
def launch_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    from datetime import datetime, timezone

    campaign = _load_campaign(db, campaign_id, current_user.id)
    if campaign.status == CampaignStatus.launched:
        raise HTTPException(status_code=400, detail="Campaign already launched")
    if campaign.status != CampaignStatus.drafts_ready:
        raise HTTPException(status_code=400, detail="All drafts must be generated before launch")

    for asset in campaign.assets:
        if asset.status != AssetStatus.approved:
            raise HTTPException(
                status_code=400,
                detail=f"All assets must be approved before launch. Asset '{asset.asset_type.value}' is not approved.",
            )
        channel = asset.option.channel if asset.option else None
        violations = validate_asset(asset.asset_type.value, channel, asset.content)
        if violations:
            raise HTTPException(
                status_code=422,
                detail=f"Asset has unresolved violations: {violations}",
            )

    campaign.status = CampaignStatus.launched
    campaign.launched_at = datetime.now(timezone.utc)
    db.commit()
    audit_service.log(
        db, current_user.id, "launch_campaign", "campaign", campaign_id,
        {"channels": [o.channel for o in campaign.options if o.selected]}
    )
    return _enrich_campaign(_load_campaign(db, campaign_id, current_user.id))
