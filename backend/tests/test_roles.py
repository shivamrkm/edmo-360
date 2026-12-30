"""Tests for role-based access control — admissions advisors must be blocked at the API level."""
import pytest
from tests.conftest import SAMPLE_BRIEF


class TestAdmissionsAdvisorBlocked:
    def test_advisor_cannot_create_brief(self, client, advisor_headers):
        r = client.post("/api/briefs", json=SAMPLE_BRIEF, headers=advisor_headers)
        assert r.status_code == 403
        assert "Marketing role required" in r.json()["detail"]

    def test_advisor_cannot_list_briefs(self, client, advisor_headers):
        r = client.get("/api/briefs", headers=advisor_headers)
        assert r.status_code == 403

    def test_advisor_cannot_create_campaign(self, client, advisor_headers, marketing_headers):
        brief_r = client.post("/api/briefs", json=SAMPLE_BRIEF, headers=marketing_headers)
        brief_id = brief_r.json()["id"]
        r = client.post(f"/api/campaigns/from-brief/{brief_id}", headers=advisor_headers)
        assert r.status_code == 403

    def test_advisor_cannot_access_campaigns(self, client, advisor_headers):
        r = client.get("/api/campaigns", headers=advisor_headers)
        assert r.status_code == 403

    def test_advisor_cannot_access_audit_logs(self, client, advisor_headers):
        r = client.get("/api/audit", headers=advisor_headers)
        assert r.status_code == 403

    def test_advisor_cannot_use_chat(self, client, advisor_headers):
        r = client.post("/api/chat", json={"message": "Plan a webinar"}, headers=advisor_headers)
        assert r.status_code == 403


class TestMarketingFullAccess:
    def test_marketing_can_create_brief(self, client, marketing_headers):
        r = client.post("/api/briefs", json=SAMPLE_BRIEF, headers=marketing_headers)
        assert r.status_code == 201
        assert r.json()["title"] == SAMPLE_BRIEF["title"]

    def test_marketing_can_list_briefs(self, client, marketing_headers):
        r = client.get("/api/briefs", headers=marketing_headers)
        assert r.status_code == 200

    def test_marketing_can_access_campaigns(self, client, marketing_headers):
        r = client.get("/api/campaigns", headers=marketing_headers)
        assert r.status_code == 200

    def test_marketing_can_access_audit(self, client, marketing_headers):
        r = client.get("/api/audit", headers=marketing_headers)
        assert r.status_code == 200


class TestUnauthenticated:
    def test_no_token_returns_401(self, client):
        r = client.get("/api/briefs")
        assert r.status_code == 401

    def test_invalid_token_returns_401(self, client):
        r = client.get("/api/briefs", headers={"Authorization": "Bearer invalid.token.here"})
        assert r.status_code == 401

    def test_health_is_public(self, client):
        r = client.get("/health")
        assert r.status_code == 200
