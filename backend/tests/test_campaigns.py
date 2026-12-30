"""Tests for campaign lifecycle, approval gates, and asset checks."""
import pytest
from tests.conftest import SAMPLE_BRIEF


def create_campaign(client, marketing_headers):
    brief_r = client.post("/api/briefs", json=SAMPLE_BRIEF, headers=marketing_headers)
    assert brief_r.status_code == 201
    brief_id = brief_r.json()["id"]
    camp_r = client.post(f"/api/campaigns/from-brief/{brief_id}", headers=marketing_headers)
    assert camp_r.status_code == 201
    return camp_r.json()


class TestCampaignCreation:
    def test_creates_campaign_with_options(self, client, marketing_headers):
        campaign = create_campaign(client, marketing_headers)
        assert campaign["status"] == "recommendations_ready"
        assert len(campaign["options"]) >= 4

    def test_options_have_required_fields(self, client, marketing_headers):
        campaign = create_campaign(client, marketing_headers)
        for opt in campaign["options"]:
            assert "channel" in opt
            assert "budget" in opt
            assert "cost_per_registration" in opt
            assert "estimated_registrations" in opt
            assert "reason" in opt


class TestApprovalGates:
    def test_cannot_approve_with_no_selection(self, client, marketing_headers):
        campaign = create_campaign(client, marketing_headers)
        r = client.post(
            f"/api/campaigns/{campaign['id']}/approve-recommendations",
            headers=marketing_headers,
        )
        assert r.status_code == 400
        assert "Select at least one" in r.json()["detail"]

    def test_approve_after_selection(self, client, marketing_headers):
        campaign = create_campaign(client, marketing_headers)
        option_id = campaign["options"][0]["id"]
        client.patch(
            f"/api/campaigns/{campaign['id']}/options/{option_id}",
            json={"selected": True},
            headers=marketing_headers,
        )
        r = client.post(
            f"/api/campaigns/{campaign['id']}/approve-recommendations",
            headers=marketing_headers,
        )
        assert r.status_code == 200
        assert r.json()["status"] == "recommendations_approved"

    def test_cannot_launch_before_drafts(self, client, marketing_headers):
        campaign = create_campaign(client, marketing_headers)
        r = client.post(f"/api/campaigns/{campaign['id']}/launch", headers=marketing_headers)
        assert r.status_code == 400

    def test_cannot_launch_with_unapproved_assets(self, client, marketing_headers):
        campaign = create_campaign(client, marketing_headers)
        option_id = campaign["options"][0]["id"]
        client.patch(
            f"/api/campaigns/{campaign['id']}/options/{option_id}",
            json={"selected": True},
            headers=marketing_headers,
        )
        client.post(
            f"/api/campaigns/{campaign['id']}/approve-recommendations",
            headers=marketing_headers,
        )
        client.post(
            f"/api/campaigns/{campaign['id']}/generate-drafts",
            headers=marketing_headers,
        )
        r = client.post(f"/api/campaigns/{campaign['id']}/launch", headers=marketing_headers)
        assert r.status_code == 400
        assert "approved" in r.json()["detail"].lower()


class TestAssetChecks:
    def test_cannot_approve_asset_with_banned_phrase(self, client, marketing_headers):
        campaign = create_campaign(client, marketing_headers)
        option_id = campaign["options"][0]["id"]
        client.patch(
            f"/api/campaigns/{campaign['id']}/options/{option_id}",
            json={"selected": True},
            headers=marketing_headers,
        )
        client.post(
            f"/api/campaigns/{campaign['id']}/approve-recommendations",
            headers=marketing_headers,
        )
        draft_r = client.post(
            f"/api/campaigns/{campaign['id']}/generate-drafts",
            headers=marketing_headers,
        )
        assets = draft_r.json()["assets"]
        asset_id = assets[0]["id"]

        client.patch(
            f"/api/assets/{asset_id}",
            json={"content": {"body": "We guarantee admission to all applicants!", "headline": "Join Us", "primary_text": "guaranteed admission now"}},
            headers=marketing_headers,
        )
        r = client.post(f"/api/assets/{asset_id}/approve", headers=marketing_headers)
        assert r.status_code == 422
        detail = r.json()["detail"]
        assert "violations" in detail or "violation" in str(detail).lower()

    def test_can_edit_and_approve_valid_asset(self, client, marketing_headers):
        campaign = create_campaign(client, marketing_headers)
        option_id = campaign["options"][0]["id"]
        client.patch(
            f"/api/campaigns/{campaign['id']}/options/{option_id}",
            json={"selected": True},
            headers=marketing_headers,
        )
        client.post(
            f"/api/campaigns/{campaign['id']}/approve-recommendations",
            headers=marketing_headers,
        )
        draft_r = client.post(
            f"/api/campaigns/{campaign['id']}/generate-drafts",
            headers=marketing_headers,
        )
        assets = draft_r.json()["assets"]
        lp = next(a for a in assets if a["asset_type"] == "landing_page")

        clean_content = {
            "hero_headline": "Join Our MBA Program",
            "hero_subheadline": "Learn from industry experts",
            "body_copy": "Explore your potential with our graduate programs.",
            "bullet_points": ["Expert faculty", "Flexible schedule"],
            "cta_text": "Register Now",
            "event_details": {"date": "2025-03-15"},
        }
        client.patch(f"/api/assets/{lp['id']}", json={"content": clean_content}, headers=marketing_headers)
        r = client.post(f"/api/assets/{lp['id']}/approve", headers=marketing_headers)
        assert r.status_code == 200
        assert r.json()["status"] == "approved"


class TestAuditLogging:
    def test_brief_creation_logged(self, client, marketing_headers):
        client.post("/api/briefs", json=SAMPLE_BRIEF, headers=marketing_headers)
        audit_r = client.get("/api/audit", headers=marketing_headers)
        logs = audit_r.json()
        actions = [log["action"] for log in logs]
        assert "create_brief" in actions

    def test_approval_logged(self, client, marketing_headers):
        campaign = create_campaign(client, marketing_headers)
        option_id = campaign["options"][0]["id"]
        client.patch(
            f"/api/campaigns/{campaign['id']}/options/{option_id}",
            json={"selected": True},
            headers=marketing_headers,
        )
        client.post(
            f"/api/campaigns/{campaign['id']}/approve-recommendations",
            headers=marketing_headers,
        )
        audit_r = client.get("/api/audit", headers=marketing_headers)
        logs = audit_r.json()
        actions = [log["action"] for log in logs]
        assert "approve_recommendations" in actions
