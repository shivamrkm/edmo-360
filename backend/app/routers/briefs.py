from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import require_marketing
from app.models.models import Brief, User
from app.schemas.schemas import BriefCreate, BriefOut
from app.services import audit_service

router = APIRouter(prefix="/api/briefs", tags=["briefs"])


@router.post("", response_model=BriefOut, status_code=201)
def create_brief(
    data: BriefCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    brief = Brief(**data.model_dump(), user_id=current_user.id)
    db.add(brief)
    db.commit()
    db.refresh(brief)
    audit_service.log(db, current_user.id, "create_brief", "brief", brief.id, {"title": brief.title})
    return BriefOut.model_validate(brief)


@router.get("", response_model=list[BriefOut])
def list_briefs(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    return [
        BriefOut.model_validate(b)
        for b in db.query(Brief).filter(Brief.user_id == current_user.id).order_by(Brief.created_at.desc()).all()
    ]


@router.get("/{brief_id}", response_model=BriefOut)
def get_brief(
    brief_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    brief = db.query(Brief).filter(Brief.id == brief_id, Brief.user_id == current_user.id).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found")
    return BriefOut.model_validate(brief)
