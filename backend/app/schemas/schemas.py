from __future__ import annotations
from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, EmailStr, Field, model_validator
from app.models.models import UserRole, CampaignStatus, AssetType, AssetStatus


# ── Auth ──────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    role: UserRole
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Brief ─────────────────────────────────────────────────────────────────────

class BriefCreate(BaseModel):
    event_type: str
    program: str
    title: str
    event_date: str
    audience: str
    registration_goal: int
    paid_budget: float


class BriefOut(BriefCreate):
    id: str
    user_id: str
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Campaign Options ──────────────────────────────────────────────────────────

class CampaignOptionOut(BaseModel):
    id: str
    channel: str
    audience_description: str
    reason: str
    budget: float
    cost_per_registration: float
    estimated_registrations: int
    selected: bool

    model_config = {"from_attributes": True}


class UpdateOptionRequest(BaseModel):
    budget: Optional[float] = None
    selected: Optional[bool] = None


class BudgetUpdateRequest(BaseModel):
    budget: float


# ── Asset ─────────────────────────────────────────────────────────────────────

class AssetOut(BaseModel):
    id: str
    campaign_id: str
    campaign_option_id: Optional[str]
    asset_type: AssetType
    content: dict[str, Any]
    status: AssetStatus
    version: int
    created_at: datetime
    approved_at: Optional[datetime]
    approved_by_id: Optional[str]
    violations: list[str] = []

    model_config = {"from_attributes": True}


class AssetUpdateRequest(BaseModel):
    content: dict[str, Any]


# ── Campaign ──────────────────────────────────────────────────────────────────

class CampaignOut(BaseModel):
    id: str
    brief_id: str
    status: CampaignStatus
    created_at: datetime
    launched_at: Optional[datetime]
    brief: BriefOut
    options: list[CampaignOptionOut]
    assets: list[AssetOut]
    total_selected_budget: float
    total_estimated_registrations: int

    model_config = {"from_attributes": True}


class CampaignSummaryOut(BaseModel):
    id: str
    brief_id: str
    status: CampaignStatus
    created_at: datetime
    launched_at: Optional[datetime]
    brief: BriefOut

    model_config = {"from_attributes": True}


# ── Audit ─────────────────────────────────────────────────────────────────────

class AuditLogOut(BaseModel):
    id: str
    user_id: str
    action: str
    entity_type: str
    entity_id: str
    metadata: dict[str, Any] = {}
    timestamp: datetime
    user: UserOut

    model_config = {"from_attributes": True}

    @model_validator(mode="before")
    @classmethod
    def remap_log_metadata(cls, data: Any) -> Any:
        if hasattr(data, "log_metadata"):
            return {
                "id": data.id,
                "user_id": data.user_id,
                "action": data.action,
                "entity_type": data.entity_type,
                "entity_id": data.entity_id,
                "metadata": data.log_metadata or {},
                "timestamp": data.timestamp,
                "user": data.user,
            }
        return data


# ── Chat ──────────────────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str
    campaign_id: Optional[str] = None
    history: list[ChatMessage] = []


class ChatResponse(BaseModel):
    reply: str
    action: Optional[str] = None
    action_data: Optional[dict[str, Any]] = None
    requires_confirmation: bool = False
