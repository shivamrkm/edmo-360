from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.core.database import get_db
from app.core.security import require_marketing
from app.models.models import User, Campaign, Brief
from app.schemas.schemas import ChatRequest, ChatResponse, BriefCreate
from app.services import text_generator
import asyncio

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("", response_model=ChatResponse)
def chat(
    request: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_marketing),
):
    generator = text_generator.get_generator()
    history = [{"role": m.role, "content": m.content} for m in request.history]

    result = asyncio.run(generator.parse_chat_intent(request.message, history))
    intent = result.get("intent", "question")
    reply = result.get("reply", "I can help with that!")
    action_data = None
    action = None
    requires_confirmation = False

    if intent == "create_brief":
        brief_data = result.get("brief", {})
        missing = [k for k, v in brief_data.items() if v is None]
        if missing:
            reply = (
                f"I picked up some details from your message. "
                f"To complete the brief, I still need: {', '.join(missing)}. "
                f"Could you provide those?"
            )
        else:
            action = "prefill_brief"
            action_data = brief_data
            requires_confirmation = True
            reply = (
                f"Here's what I've got for your campaign brief:\n\n"
                f"**Event:** {brief_data.get('title', brief_data.get('event_type'))}\n"
                f"**Program:** {brief_data.get('program')}\n"
                f"**Date:** {brief_data.get('event_date')}\n"
                f"**Budget:** ${brief_data.get('paid_budget')}\n\n"
                f"Does this look right? Click Confirm to use these details."
            )
    elif intent == "approve_recommendations":
        if not request.campaign_id:
            reply = "Which campaign would you like to approve recommendations for?"
        else:
            action = "approve_recommendations"
            action_data = {"campaign_id": request.campaign_id}
            requires_confirmation = True
            reply = "I'll approve the selected recommendations. Please confirm to proceed."
    elif intent == "launch":
        if not request.campaign_id:
            reply = "Which campaign would you like to launch?"
        else:
            action = "launch_campaign"
            action_data = {"campaign_id": request.campaign_id}
            requires_confirmation = True
            reply = "Ready to launch this campaign? This will activate all approved assets. Please confirm."
    else:
        reply = result.get(
            "reply",
            "I can help you plan campaigns, generate recommendations, review drafts, and launch. "
            "Try: 'Plan a webinar for the Online MBA on March 15 with $5,000'",
        )

    return ChatResponse(
        reply=reply,
        action=action,
        action_data=action_data,
        requires_confirmation=requires_confirmation,
    )
