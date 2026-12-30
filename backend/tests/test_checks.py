"""Tests for server-side content validation checks."""
import pytest
from app.services.checks_service import (
    validate_asset,
    check_banned_phrases,
    check_google_ad_limits,
    check_registration_form,
    GOOGLE_HEADLINE_LIMIT,
    GOOGLE_DESCRIPTION_LIMIT,
)


class TestGoogleAdLimits:
    def test_headline_within_limit(self):
        content = {"headlines": ["Join MBA Program"], "descriptions": ["Short desc"]}
        assert check_google_ad_limits(content) == []

    def test_headline_exceeds_limit(self):
        long_headline = "A" * (GOOGLE_HEADLINE_LIMIT + 1)
        content = {"headlines": [long_headline], "descriptions": []}
        violations = check_google_ad_limits(content)
        assert len(violations) == 1
        assert "30" in violations[0]

    def test_description_exceeds_limit(self):
        long_desc = "A" * (GOOGLE_DESCRIPTION_LIMIT + 1)
        content = {"headlines": [], "descriptions": [long_desc]}
        violations = check_google_ad_limits(content)
        assert len(violations) == 1
        assert "90" in violations[0]

    def test_multiple_violations(self):
        content = {
            "headlines": ["A" * 31, "B" * 31],
            "descriptions": ["C" * 91],
        }
        violations = check_google_ad_limits(content)
        assert len(violations) == 3

    def test_exact_limit_passes(self):
        content = {
            "headlines": ["A" * GOOGLE_HEADLINE_LIMIT],
            "descriptions": ["B" * GOOGLE_DESCRIPTION_LIMIT],
        }
        assert check_google_ad_limits(content) == []


class TestBannedPhrases:
    def test_clean_content_passes(self):
        content = {"body": "Explore our MBA program and advance your career."}
        assert check_banned_phrases(content) == []

    def test_guaranteed_admission_blocked(self):
        content = {"body": "We offer guaranteed admission to all applicants."}
        violations = check_banned_phrases(content)
        assert len(violations) > 0

    def test_guaranteed_results_blocked(self):
        content = {"headline": "Guaranteed results for your career"}
        violations = check_banned_phrases(content)
        assert len(violations) > 0

    def test_case_insensitive(self):
        content = {"body": "GUARANTEED ADMISSION for all qualified applicants."}
        violations = check_banned_phrases(content)
        assert len(violations) > 0

    def test_nested_content_scanned(self):
        content = {"sections": [{"text": "We guarantee admission to our program."}]}
        violations = check_banned_phrases(content)
        assert len(violations) > 0

    def test_100_percent_acceptance_blocked(self):
        content = {"body": "Our 100% acceptance rate makes us the top choice."}
        violations = check_banned_phrases(content)
        assert len(violations) > 0


class TestRegistrationForm:
    def test_form_with_consent_passes(self):
        content = {
            "fields": [
                {"name": "email", "type": "email"},
                {"name": "email_consent", "type": "checkbox"},
            ]
        }
        assert check_registration_form(content) == []

    def test_form_missing_consent_fails(self):
        content = {
            "fields": [
                {"name": "email", "type": "email"},
                {"name": "phone", "type": "tel"},
            ]
        }
        violations = check_registration_form(content)
        assert len(violations) == 1
        assert "email consent" in violations[0].lower()

    def test_empty_form_fails(self):
        content = {"fields": []}
        violations = check_registration_form(content)
        assert len(violations) > 0


class TestValidateAsset:
    def test_google_ad_copy_checks_limits(self):
        violations = validate_asset(
            "ad_copy", "Google Search",
            {"headlines": ["A" * 35], "descriptions": ["B" * 10]}
        )
        assert any("30" in v for v in violations)

    def test_non_google_does_not_check_char_limits(self):
        violations = validate_asset(
            "ad_copy", "Meta Ads",
            {"primary_text": "A" * 500, "headline": "Any length headline here ok"}
        )
        assert not any("30" in v or "90" in v for v in violations)

    def test_registration_form_checks_consent(self):
        violations = validate_asset("registration_form", None, {"fields": []})
        assert any("consent" in v.lower() for v in violations)

    def test_landing_page_checks_banned_phrases(self):
        violations = validate_asset(
            "landing_page", None,
            {"hero_headline": "Guaranteed admission to Connected University"}
        )
        assert len(violations) > 0
