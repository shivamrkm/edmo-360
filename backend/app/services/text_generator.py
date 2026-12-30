"""
Text generation strategy pattern.

TemplateGenerator  — always available, deterministic, works offline.
GeminiGenerator    — requires GEMINI_API_KEY env var, falls back to templates on error.

The factory function `get_generator()` picks the right implementation at runtime.
"""
from __future__ import annotations

import json
import logging
from abc import ABC, abstractmethod
from typing import Any

logger = logging.getLogger(__name__)

CHANNEL_DEFAULTS = {
    "Meta Ads": {"budget_pct": 0.30, "cpr": 18.0},
    "Google Search": {"budget_pct": 0.25, "cpr": 22.0},
    "LinkedIn Ads": {"budget_pct": 0.20, "cpr": 45.0},
    "Retargeting": {"budget_pct": 0.15, "cpr": 12.0},
    "Organic Social": {"budget_pct": 0.05, "cpr": 8.0},
    "Email": {"budget_pct": 0.05, "cpr": 5.0},
}


# ── Abstract Base ─────────────────────────────────────────────────────────────

class TextGeneratorStrategy(ABC):
    @abstractmethod
    async def generate_campaign_options(self, brief: dict[str, Any]) -> list[dict[str, Any]]:
        ...

    @abstractmethod
    async def generate_ad_copy(
        self, channel: str, brief: dict[str, Any], option: dict[str, Any]
    ) -> dict[str, Any]:
        ...

    @abstractmethod
    async def generate_landing_page(self, brief: dict[str, Any]) -> dict[str, Any]:
        ...

    @abstractmethod
    async def generate_registration_form(self, brief: dict[str, Any]) -> dict[str, Any]:
        ...

    @abstractmethod
    async def parse_chat_intent(
        self, message: str, history: list[dict]
    ) -> dict[str, Any]:
        ...


# ── Template Generator ────────────────────────────────────────────────────────

class TemplateGenerator(TextGeneratorStrategy):
    """Deterministic, offline fallback using hand-crafted templates."""

    async def generate_campaign_options(self, brief: dict[str, Any]) -> list[dict[str, Any]]:
        budget = brief["paid_budget"]
        program = brief["program"]
        audience = brief["audience"]
        title = brief["title"]

        options = []
        for channel, cfg in CHANNEL_DEFAULTS.items():
            ch_budget = round(budget * cfg["budget_pct"], 2)
            cpr = cfg["cpr"]
            est = int(ch_budget / cpr) if ch_budget > 0 else 20
            options.append(
                {
                    "channel": channel,
                    "audience_description": _audience_desc(channel, program, audience),
                    "reason": _reason(channel, program),
                    "budget": ch_budget,
                    "cost_per_registration": cpr,
                    "estimated_registrations": est,
                }
            )
        return options

    async def generate_ad_copy(
        self, channel: str, brief: dict[str, Any], option: dict[str, Any]
    ) -> dict[str, Any]:
        return _template_ad_copy(channel, brief, option)

    async def generate_landing_page(self, brief: dict[str, Any]) -> dict[str, Any]:
        return _template_landing_page(brief)

    async def generate_registration_form(self, brief: dict[str, Any]) -> dict[str, Any]:
        return _template_registration_form(brief)

    async def parse_chat_intent(self, message: str, history: list[dict]) -> dict[str, Any]:
        return _parse_chat_template(message)


# ── Gemini Generator ──────────────────────────────────────────────────────────

class GeminiGenerator(TextGeneratorStrategy):
    """AI-powered generation using Google Gemini 1.5 Flash."""

    def __init__(self, api_key: str):
        import google.generativeai as genai

        genai.configure(api_key=api_key)
        self._model = genai.GenerativeModel(
            "gemini-2.5-flash-lite",
            generation_config={"response_mime_type": "application/json", "temperature": 0.7},
        )
        self._fallback = TemplateGenerator()

    async def _call(self, prompt: str, fallback_fn):
        import asyncio

        loop = asyncio.get_event_loop()
        try:
            response = await loop.run_in_executor(
                None, lambda: self._model.generate_content(prompt)
            )
            return json.loads(response.text)
        except Exception as exc:
            logger.warning("Gemini call failed (%s), using template fallback", exc)
            return await fallback_fn()

    async def generate_campaign_options(self, brief: dict[str, Any]) -> list[dict[str, Any]]:
        prompt = f"""You are an expert university digital marketing strategist for Connected University.

Given this event brief, generate exactly 6 campaign channel options. Return ONLY a JSON array.

Brief:
- Event type: {brief['event_type']}
- Program: {brief['program']}
- Title: {brief['title']}
- Date: {brief['event_date']}
- Target audience: {brief['audience']}
- Registration goal: {brief['registration_goal']} registrations
- Paid budget: ${brief['paid_budget']}

Generate options for these channels: Meta Ads, Google Search, LinkedIn Ads, Retargeting, Organic Social, Email.
Allocate budget sensibly. Email can have $0 budget (organic channel).

Each option must have:
- channel (exact channel name from the list)
- audience_description (1-2 sentences, specific to channel)
- reason (why this channel for this event and audience)
- budget (dollar amount allocated, respecting total paid_budget)
- cost_per_registration (realistic CPR for this channel in higher-ed)
- estimated_registrations (budget / cost_per_registration, integer)

IMPORTANT: Never promise guaranteed admission or guaranteed outcomes in any text.

Return: [{{"channel": "...", "audience_description": "...", "reason": "...", "budget": 0.0, "cost_per_registration": 0.0, "estimated_registrations": 0}}]"""

        return await self._call(
            prompt, lambda: self._fallback.generate_campaign_options(brief)
        )

    async def generate_ad_copy(
        self, channel: str, brief: dict[str, Any], option: dict[str, Any]
    ) -> dict[str, Any]:
        channel_instructions = {
            "Google Search": 'Return: {"channel": "Google Search", "headlines": ["max 30 chars each", "headline 2", "headline 3"], "descriptions": ["max 90 chars each", "description 2"], "final_url": "https://connected.edu/register"}',
            "Meta Ads": 'Return: {"channel": "Meta Ads", "primary_text": "...", "headline": "...", "description": "...", "cta": "Learn More"}',
            "LinkedIn Ads": 'Return: {"channel": "LinkedIn Ads", "intro_text": "...", "headline": "...", "description": "...", "cta": "Register Now"}',
            "Retargeting": 'Return: {"channel": "Retargeting", "primary_text": "...", "headline": "...", "description": "...", "cta": "Register Now"}',
            "Organic Social": 'Return: {"channel": "Organic Social", "caption": "...", "hashtags": ["#ConnectedU", "#MBA"], "cta": "Link in bio"}',
            "Email": 'Return: {"channel": "Email", "subject_line": "...", "preview_text": "...", "body": "...", "cta_text": "Register Now", "cta_url": "https://connected.edu/register"}',
        }

        spec = channel_instructions.get(channel, channel_instructions["Meta Ads"])

        prompt = f"""Write ad copy for {channel} for Connected University. Be compelling and truthful.

Event: {brief['title']} ({brief['event_type']})
Program: {brief['program']}
Date: {brief['event_date']}
Target audience: {option['audience_description']}

CRITICAL RULES:
- Google Search headlines MUST be 30 characters or fewer
- Google Search descriptions MUST be 90 characters or fewer
- Never promise guaranteed admission, guaranteed outcomes, or guaranteed results
- Keep copy factual, inspiring, and audience-appropriate

{spec}"""

        return await self._call(
            prompt, lambda: self._fallback.generate_ad_copy(channel, brief, option)
        )

    async def generate_landing_page(self, brief: dict[str, Any]) -> dict[str, Any]:
        prompt = f"""Create landing page copy for Connected University for this event.

Event: {brief['title']} ({brief['event_type']})
Program: {brief['program']}
Date: {brief['event_date']}
Audience: {brief['audience']}

RULES: Never guarantee admission or outcomes. Keep content inspiring and factual.

Return: {{
  "hero_headline": "...",
  "hero_subheadline": "...",
  "body_copy": "...",
  "bullet_points": ["point 1", "point 2", "point 3", "point 4"],
  "cta_text": "Register Now",
  "event_details": {{"date": "...", "time": "...", "format": "...", "program": "..."}}
}}"""

        return await self._call(prompt, lambda: self._fallback.generate_landing_page(brief))

    async def generate_registration_form(self, brief: dict[str, Any]) -> dict[str, Any]:
        prompt = f"""Create a registration form configuration for Connected University.

Event: {brief['title']}
Program: {brief['program']}

MUST include an email_consent checkbox field. Return JSON:
{{
  "title": "...",
  "fields": [
    {{"name": "first_name", "type": "text", "label": "First Name", "required": true}},
    {{"name": "last_name", "type": "text", "label": "Last Name", "required": true}},
    {{"name": "email", "type": "email", "label": "Email Address", "required": true}},
    {{"name": "phone", "type": "tel", "label": "Phone Number", "required": false}},
    {{"name": "program_interest", "type": "select", "label": "Program of Interest", "required": true, "options": ["..."]}},
    {{"name": "how_heard", "type": "select", "label": "How did you hear about us?", "required": false, "options": ["Social Media", "Search Engine", "Email", "Friend/Colleague", "Other"]}},
    {{"name": "email_consent", "type": "checkbox", "label": "I agree to receive email communications from Connected University about programs, events, and updates.", "required": true}}
  ],
  "submit_text": "Reserve My Spot"
}}"""

        return await self._call(
            prompt, lambda: self._fallback.generate_registration_form(brief)
        )

    async def parse_chat_intent(self, message: str, history: list[dict]) -> dict[str, Any]:
        history_text = "\n".join(
            f"{m['role'].upper()}: {m['content']}" for m in history[-6:]
        )
        prompt = f"""You are an assistant for the EDMO 360 Campaign Planner for Connected University.

Extract campaign brief details from the user's message. Return ONLY JSON.

Conversation history:
{history_text}

User message: {message}

Extract what you can. Use null for missing fields.
Return: {{
  "intent": "create_brief" | "approve_recommendations" | "approve_asset" | "launch" | "question" | "other",
  "brief": {{
    "event_type": "webinar|open_house|info_session|campus_tour|other",
    "program": "program name or null",
    "title": "event title or null",
    "event_date": "YYYY-MM-DD or null",
    "audience": "target audience description or null",
    "registration_goal": integer_or_null,
    "paid_budget": float_or_null
  }},
  "reply": "conversational response to show user"
}}"""

        try:
            return await self._call(prompt, lambda: _parse_chat_template(message))
        except Exception:
            return _parse_chat_template(message)


# ── Template helpers ──────────────────────────────────────────────────────────

def _audience_desc(channel: str, program: str, audience: str) -> str:
    mapping = {
        "Meta Ads": f"Facebook and Instagram users interested in {program} — {audience}",
        "Google Search": f"High-intent searchers looking for {program} programs online",
        "LinkedIn Ads": f"Working professionals and alumni considering {program}",
        "Retargeting": f"Visitors who viewed Connected University program pages but haven't registered",
        "Organic Social": f"Current followers and engaged community on Instagram, LinkedIn, and Facebook",
        "Email": f"Warm CRM contacts who expressed interest in {program} or similar programs",
    }
    return mapping.get(channel, f"{audience} reached via {channel}")


def _reason(channel: str, program: str) -> str:
    mapping = {
        "Meta Ads": f"Broad reach with strong visual storytelling for {program} awareness and lead generation",
        "Google Search": "Captures prospective students actively searching for university programs — highest purchase intent",
        "LinkedIn Ads": f"Premium B2B targeting ideal for graduate and professional {program} programs",
        "Retargeting": "Re-engages high-intent visitors who already showed interest but didn't convert",
        "Organic Social": "Builds authentic brand presence and community trust at zero media cost",
        "Email": "Highest ROI channel for warm leads — personalized outreach to engaged CRM contacts",
    }
    return mapping.get(channel, f"Effective reach for {program} target audience")


def _template_ad_copy(channel: str, brief: dict, option: dict) -> dict:
    title = brief["title"]
    program = brief["program"]
    date = brief["event_date"]
    school = "Connected University"

    if channel == "Google Search":
        return {
            "channel": "Google Search",
            "headlines": [
                f"Join {program[:20]}",
                f"Free Event - Register",
                f"{school[:18]} Event",
            ],
            "descriptions": [
                f"Explore the {program} at {school}. Secure your spot for our upcoming {brief['event_type']}.",
                f"Learn about our {program} program. Reserve your place at our upcoming event on {date}.",
            ],
            "final_url": "https://connected.edu/register",
        }
    elif channel == "LinkedIn Ads":
        return {
            "channel": "LinkedIn Ads",
            "intro_text": (
                f"Are you considering advancing your career with a {program}? "
                f"Join {school} for an exclusive {brief['event_type']} and discover how our program "
                f"can help you reach your professional goals. Connect with faculty, current students, "
                f"and alumni who've made the leap."
            ),
            "headline": f"Explore {program} at {school}",
            "description": f"Join us for '{title}' — {date}. Meet faculty and learn about the program.",
            "cta": "Register Now",
        }
    elif channel == "Email":
        return {
            "channel": "Email",
            "subject_line": f"You're Invited: {title} at {school}",
            "preview_text": f"Join us for an exclusive {brief['event_type']} about our {program}",
            "body": (
                f"Dear Prospective Student,\n\n"
                f"We'd like to invite you to '{title}', an upcoming {brief['event_type']} "
                f"hosted by {school}.\n\n"
                f"This is a great opportunity to:\n"
                f"• Learn about our {program} curriculum\n"
                f"• Meet faculty and current students\n"
                f"• Get your questions answered\n"
                f"• Explore your options\n\n"
                f"Date: {date}\n\n"
                f"We look forward to meeting you."
            ),
            "cta_text": "Reserve Your Spot",
            "cta_url": "https://connected.edu/register",
        }
    elif channel == "Organic Social":
        return {
            "channel": "Organic Social",
            "caption": (
                f"Thinking about {program}? Come meet us! 🎓\n\n"
                f"We're hosting '{title}' — a {brief['event_type']} where you can explore "
                f"our {program} and connect with the {school} community.\n\n"
                f"Date: {date}\n"
                f"🔗 Link in bio to register (free!)"
            ),
            "hashtags": [
                f"#{school.replace(' ', '')}",
                f"#{program.replace(' ', '')}",
                "#GradSchool",
                "#CampusEvent",
                "#HigherEd",
            ],
            "cta": "Link in bio",
        }
    else:
        return {
            "channel": channel,
            "primary_text": (
                f"Discover what {school}'s {program} can do for your future. "
                f"Join us for '{title}' on {date} — a {brief['event_type']} where "
                f"you can explore opportunities, meet the team, and take the next step."
            ),
            "headline": f"Explore {program} at {school}",
            "description": f"Free {brief['event_type']} · {date} · {school}",
            "cta": "Register Now",
        }


def _template_landing_page(brief: dict) -> dict:
    return {
        "hero_headline": f"Join Us for {brief['title']}",
        "hero_subheadline": (
            f"An exclusive {brief['event_type']} hosted by Connected University "
            f"for prospective {brief['program']} students."
        ),
        "body_copy": (
            f"This {brief['event_type']} is designed for {brief['audience']} who want to "
            f"learn more about Connected University's {brief['program']} program. "
            f"Meet faculty, current students, and alumni. Get your questions answered. "
            f"Explore what makes our program unique."
        ),
        "bullet_points": [
            f"Learn about the {brief['program']} curriculum and career outcomes",
            "Meet faculty and current students in an informal setting",
            "Ask questions and get honest, detailed answers",
            "Understand the application process and timelines",
        ],
        "cta_text": "Reserve Your Free Spot",
        "event_details": {
            "date": brief["event_date"],
            "format": brief["event_type"].replace("_", " ").title(),
            "program": brief["program"],
            "institution": "Connected University",
        },
    }


def _template_registration_form(brief: dict) -> dict:
    return {
        "title": f"Register for {brief['title']}",
        "fields": [
            {"name": "first_name", "type": "text", "label": "First Name", "required": True},
            {"name": "last_name", "type": "text", "label": "Last Name", "required": True},
            {"name": "email", "type": "email", "label": "Email Address", "required": True},
            {"name": "phone", "type": "tel", "label": "Phone Number", "required": False},
            {
                "name": "program_interest",
                "type": "select",
                "label": "Program of Interest",
                "required": True,
                "options": [
                    brief["program"],
                    "Other Graduate Program",
                    "Undergraduate Program",
                    "Certificate Program",
                ],
            },
            {
                "name": "how_heard",
                "type": "select",
                "label": "How did you hear about us?",
                "required": False,
                "options": ["Social Media", "Search Engine", "Email", "Friend/Colleague", "Other"],
            },
            {
                "name": "email_consent",
                "type": "checkbox",
                "label": (
                    "I agree to receive email communications from Connected University "
                    "about programs, events, and updates. You may unsubscribe at any time."
                ),
                "required": True,
            },
        ],
        "submit_text": "Reserve My Spot",
    }


def _parse_chat_template(message: str) -> dict:
    import re

    msg_lower = message.lower()
    brief = {
        "event_type": None,
        "program": None,
        "title": None,
        "event_date": None,
        "audience": None,
        "registration_goal": None,
        "paid_budget": None,
    }

    for etype in ["webinar", "open house", "info session", "campus tour", "workshop", "seminar"]:
        if etype in msg_lower:
            brief["event_type"] = etype.replace(" ", "_")
            break

    budget_match = re.search(r"\$\s*([\d,]+(?:\.\d+)?)\s*k?", message, re.IGNORECASE)
    if budget_match:
        val = float(budget_match.group(1).replace(",", ""))
        if "k" in budget_match.group(0).lower():
            val *= 1000
        brief["paid_budget"] = val

    date_match = re.search(
        r"(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}",
        message,
        re.IGNORECASE,
    )
    if date_match:
        brief["event_date"] = date_match.group(0)

    for prog in ["mba", "online mba", "ms", "phd", "undergraduate", "certificate"]:
        if prog in msg_lower:
            brief["program"] = prog.upper()
            break

    return {
        "intent": "create_brief",
        "brief": brief,
        "reply": (
            "I can help you plan that campaign! Let me confirm the details I picked up "
            "and fill in anything missing."
        ),
    }


# ── Factory ───────────────────────────────────────────────────────────────────

def get_generator() -> TextGeneratorStrategy:
    from app.core.config import get_settings

    settings = get_settings()
    if settings.gemini_api_key:
        try:
            return GeminiGenerator(settings.gemini_api_key)
        except Exception as exc:
            logger.warning("Failed to init GeminiGenerator (%s), using templates", exc)
    return TemplateGenerator()
