import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.database import Base, get_db
from app.core.security import hash_password
from app.models.models import User, UserRole
from app.main import app

TEST_DB_URL = "sqlite:///./test_edmo.db"
engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True, scope="function")
def setup_db():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    db.add(User(
        id="marketing-user-1",
        email="marketer@connected.edu",
        name="Test Marketer",
        role=UserRole.marketing,
        hashed_password=hash_password("testpass123"),
    ))
    db.add(User(
        id="advisor-user-1",
        email="advisor@connected.edu",
        name="Test Advisor",
        role=UserRole.admissions_advisor,
        hashed_password=hash_password("testpass123"),
    ))
    db.commit()
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def marketing_token(client):
    r = client.post("/api/auth/login", json={"email": "marketer@connected.edu", "password": "testpass123"})
    return r.json()["access_token"]


@pytest.fixture
def advisor_token(client):
    r = client.post("/api/auth/login", json={"email": "advisor@connected.edu", "password": "testpass123"})
    return r.json()["access_token"]


@pytest.fixture
def marketing_headers(marketing_token):
    return {"Authorization": f"Bearer {marketing_token}"}


@pytest.fixture
def advisor_headers(advisor_token):
    return {"Authorization": f"Bearer {advisor_token}"}


SAMPLE_BRIEF = {
    "event_type": "webinar",
    "program": "Online MBA",
    "title": "MBA Info Session",
    "event_date": "2025-03-15",
    "audience": "Working professionals with 3+ years experience",
    "registration_goal": 100,
    "paid_budget": 5000.0,
}
