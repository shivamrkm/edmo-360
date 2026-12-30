from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.core.database import get_db
from app.core.security import require_marketing
from app.models.models import Asset, Campaign, Brief, User, AssetStatus, AssetType
from app.schemas.schemas import AssetOut, AssetUpdateRequest
from app.services import audit_service, text_generator
from app.services.checks_service import validate_asset
import asyncio

router = APIRouter(prefix="/api/assets", tags=["assets"])


def _load_asset(db: Session, asset_id: str, user_id: str) -> Asset:
    asset = (
        db.query(Asset)
        .options(joinedload(Asset.option), joinedload(Asset.campaign).joinedload(Campaign.brief))
        .join(Campaign)
        .join(Brief)
        .filter(Asset.id == asset_id, Brief.user_id == user_id)
        .first()
    )
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return asset


def _asset_to_out(asset: Asset) -> AssetOut:
    channel = asset.option.channel if asset.option else None
    violations = validate_asset(asset.asset_type.value, channel, asset.content)
    return AssetOut(
        **{k: getattr(asset, k) for k in AssetOut.model_fields if hasattr(asset, k)},
        violations=violations,
    )


@router.get("/{asset_id}", response_model=AssetOut)
def get_asset(
    asset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    return _asset_to_out(_load_asset(db, asset_id, current_user.id))


@router.patch("/{asset_id}", response_model=AssetOut)
def edit_asset(
    asset_id: str,
    data: AssetUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    asset = _load_asset(db, asset_id, current_user.id)
    asset.content = data.content
    asset.status = AssetStatus.pending
    db.commit()
    db.refresh(asset)
    audit_service.log(
        db, current_user.id, "edit_asset", "asset", asset_id,
        {"asset_type": asset.asset_type.value}
    )
    return _asset_to_out(asset)


@router.post("/{asset_id}/approve", response_model=AssetOut)
def approve_asset(
    asset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    asset = _load_asset(db, asset_id, current_user.id)
    channel = asset.option.channel if asset.option else None
    violations = validate_asset(asset.asset_type.value, channel, asset.content)

    if violations:
        raise HTTPException(
            status_code=422,
            detail={"message": "Asset has policy violations", "violations": violations},
        )

    asset.status = AssetStatus.approved
    asset.approved_at = datetime.now(timezone.utc)
    asset.approved_by_id = current_user.id
    db.commit()
    db.refresh(asset)
    audit_service.log(
        db, current_user.id, "approve_asset", "asset", asset_id,
        {"asset_type": asset.asset_type.value}
    )
    return _asset_to_out(asset)


@router.post("/{asset_id}/reject", response_model=AssetOut)
def reject_asset(
    asset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    asset = _load_asset(db, asset_id, current_user.id)
    asset.status = AssetStatus.rejected
    db.commit()
    db.refresh(asset)
    audit_service.log(
        db, current_user.id, "reject_asset", "asset", asset_id,
        {"asset_type": asset.asset_type.value}
    )
    return _asset_to_out(asset)


@router.post("/{asset_id}/regenerate", response_model=AssetOut)
def regenerate_asset(
    asset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    asset = _load_asset(db, asset_id, current_user.id)
    brief = asset.campaign.brief
    brief_dict = {
        "event_type": brief.event_type,
        "program": brief.program,
        "title": brief.title,
        "event_date": brief.event_date,
        "audience": brief.audience,
        "registration_goal": brief.registration_goal,
        "paid_budget": brief.paid_budget,
    }

    generator = text_generator.get_generator()

    if asset.asset_type == AssetType.ad_copy and asset.option:
        opt_dict = {
            "channel": asset.option.channel,
            "audience_description": asset.option.audience_description,
            "budget": asset.option.budget,
        }
        new_content = asyncio.run(
            generator.generate_ad_copy(asset.option.channel, brief_dict, opt_dict)
        )
    elif asset.asset_type == AssetType.landing_page:
        new_content = asyncio.run(generator.generate_landing_page(brief_dict))
    else:
        new_content = asyncio.run(generator.generate_registration_form(brief_dict))

    asset.content = new_content
    asset.status = AssetStatus.pending
    asset.version += 1
    asset.approved_at = None
    asset.approved_by_id = None
    db.commit()
    db.refresh(asset)
    audit_service.log(
        db, current_user.id, "regenerate_asset", "asset", asset_id,
        {"asset_type": asset.asset_type.value, "version": asset.version}
    )
    return _asset_to_out(asset)
