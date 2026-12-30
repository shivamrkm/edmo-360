import re
from typing import Any

GOOGLE_HEADLINE_LIMIT = 30
GOOGLE_DESCRIPTION_LIMIT = 90

BANNED_PATTERNS = [
    r"guaranteed?\s+admission",
    r"guaranteed?\s+acceptance",
    r"guaranteed?\s+results?",
    r"guaranteed?\s+outcomes?",
    r"100\s*%\s+acceptance",
    r"you\s+will\s+be\s+admitted",
    r"admission\s+guaranteed",
    r"we\s+guarantee",
    r"secure\s+your\s+admission",
    r"promise\s+(you\s+)?(admission|acceptance|enrollment)",
    r"assured?\s+(admission|acceptance)",
    r"certain\s+to\s+be\s+admitted",
    r"definitely\s+(get\s+in|accepted|admitted)",
]

_BANNED_RE = re.compile("|".join(BANNED_PATTERNS), re.IGNORECASE)


def _all_text(content: dict[str, Any]) -> str:
    def extract(v: Any) -> str:
        if isinstance(v, str):
            return v
        if isinstance(v, list):
            return " ".join(extract(i) for i in v)
        if isinstance(v, dict):
            return " ".join(extract(vv) for vv in v.values())
        return ""

    return extract(content)


def check_banned_phrases(content: dict[str, Any]) -> list[str]:
    text = _all_text(content)
    matches = set(m.group() for m in _BANNED_RE.finditer(text))
    if matches:
        return [f"Content promises admission or outcomes: '{m}'" for m in matches]
    return []


def check_google_ad_limits(content: dict[str, Any]) -> list[str]:
    violations = []
    for headline in content.get("headlines", []):
        if len(headline) > GOOGLE_HEADLINE_LIMIT:
            violations.append(
                f"Google headline '{headline[:20]}...' is {len(headline)} chars (max {GOOGLE_HEADLINE_LIMIT})"
            )
    for desc in content.get("descriptions", []):
        if len(desc) > GOOGLE_DESCRIPTION_LIMIT:
            violations.append(
                f"Google description is {len(desc)} chars (max {GOOGLE_DESCRIPTION_LIMIT})"
            )
    return violations


def check_registration_form(content: dict[str, Any]) -> list[str]:
    fields = content.get("fields", [])
    has_consent = any(
        f.get("name") in ("email_consent", "consent", "marketing_consent")
        for f in fields
        if isinstance(f, dict)
    )
    if not has_consent:
        return ["Registration form is missing an email consent checkbox field"]
    return []


def validate_asset(asset_type: str, channel: str | None, content: dict[str, Any]) -> list[str]:
    violations: list[str] = []

    violations.extend(check_banned_phrases(content))

    if asset_type == "ad_copy" and channel == "Google Search":
        violations.extend(check_google_ad_limits(content))

    if asset_type == "registration_form":
        violations.extend(check_registration_form(content))

    return violations
