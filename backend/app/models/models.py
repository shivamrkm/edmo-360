import uuid
from datetime import datetime, timezone
from enum import Enum as PyEnum
from sqlalchemy import (
    String, DateTime, Float, Integer, Boolean, Text, Enum, ForeignKey, JSON
)
from sqlalchemy.orm import mapped_column, Mapped, relationship
from app.core.database import Base


def now_utc():
    return datetime.now(timezone.utc)


def new_uuid():
    return str(uuid.uuid4())


class UserRole(str, PyEnum):
    marketing = "marketing"
    admissions_advisor = "admissions_advisor"


class CampaignStatus(str, PyEnum):
    recommendations_pending = "recommendations_pending"
    recommendations_ready = "recommendations_ready"
    recommendations_approved = "recommendations_approved"
    drafts_generating = "drafts_generating"
    drafts_ready = "drafts_ready"
    launched = "launched"


class AssetType(str, PyEnum):
    ad_copy = "ad_copy"
    landing_page = "landing_page"
    registration_form = "registration_form"


class AssetStatus(str, PyEnum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_uuid)
    email: Mapped[str] = mapped_column(String, unique=True, index=True)
    name: Mapped[str] = mapped_column(String)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole))
    hashed_password: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)

    briefs: Mapped[list["Brief"]] = relationship("Brief", back_populates="owner")
    audit_logs: Mapped[list["AuditLog"]] = relationship("AuditLog", back_populates="user")


class Brief(Base):
    __tablename__ = "briefs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"))
    event_type: Mapped[str] = mapped_column(String)
    program: Mapped[str] = mapped_column(String)
    title: Mapped[str] = mapped_column(String)
    event_date: Mapped[str] = mapped_column(String)
    audience: Mapped[str] = mapped_column(String)
    registration_goal: Mapped[int] = mapped_column(Integer)
    paid_budget: Mapped[float] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)

    owner: Mapped["User"] = relationship("User", back_populates="briefs")
    campaigns: Mapped[list["Campaign"]] = relationship("Campaign", back_populates="brief")


class Campaign(Base):
    __tablename__ = "campaigns"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_uuid)
    brief_id: Mapped[str] = mapped_column(String, ForeignKey("briefs.id"))
    status: Mapped[CampaignStatus] = mapped_column(
        Enum(CampaignStatus), default=CampaignStatus.recommendations_pending
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)
    launched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    brief: Mapped["Brief"] = relationship("Brief", back_populates="campaigns")
    options: Mapped[list["CampaignOption"]] = relationship(
        "CampaignOption", back_populates="campaign", cascade="all, delete-orphan"
    )
    assets: Mapped[list["Asset"]] = relationship(
        "Asset", back_populates="campaign", cascade="all, delete-orphan"
    )


class CampaignOption(Base):
    __tablename__ = "campaign_options"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_uuid)
    campaign_id: Mapped[str] = mapped_column(String, ForeignKey("campaigns.id"))
    channel: Mapped[str] = mapped_column(String)
    audience_description: Mapped[str] = mapped_column(Text)
    reason: Mapped[str] = mapped_column(Text)
    budget: Mapped[float] = mapped_column(Float, default=0.0)
    cost_per_registration: Mapped[float] = mapped_column(Float, default=0.0)
    estimated_registrations: Mapped[int] = mapped_column(Integer, default=0)
    selected: Mapped[bool] = mapped_column(Boolean, default=False)

    campaign: Mapped["Campaign"] = relationship("Campaign", back_populates="options")
    ad_assets: Mapped[list["Asset"]] = relationship(
        "Asset",
        primaryjoin="and_(Asset.campaign_option_id == CampaignOption.id)",
        back_populates="option",
    )


class Asset(Base):
    __tablename__ = "assets"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_uuid)
    campaign_id: Mapped[str] = mapped_column(String, ForeignKey("campaigns.id"))
    campaign_option_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("campaign_options.id"), nullable=True
    )
    asset_type: Mapped[AssetType] = mapped_column(Enum(AssetType))
    content: Mapped[dict] = mapped_column(JSON)
    status: Mapped[AssetStatus] = mapped_column(Enum(AssetStatus), default=AssetStatus.pending)
    version: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    approved_by_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("users.id"), nullable=True
    )

    campaign: Mapped["Campaign"] = relationship("Campaign", back_populates="assets")
    option: Mapped["CampaignOption | None"] = relationship(
        "CampaignOption", back_populates="ad_assets"
    )


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String)
    entity_type: Mapped[str] = mapped_column(String)
    entity_id: Mapped[str] = mapped_column(String)
    log_metadata: Mapped[dict] = mapped_column("metadata", JSON, default=dict)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)

    user: Mapped["User"] = relationship("User", back_populates="audit_logs")
