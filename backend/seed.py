"""Seed 10 demo users into the database (7 marketing, 3 admissions advisors)."""
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from app.core.database import SessionLocal, init_db
from app.core.security import hash_password
from app.models.models import User, UserRole

USERS = [
    # Marketing team
    {"email": "sarah.chen@connected.edu", "name": "Sarah Chen", "role": UserRole.marketing},
    {"email": "michael.torres@connected.edu", "name": "Michael Torres", "role": UserRole.marketing},
    {"email": "jessica.park@connected.edu", "name": "Jessica Park", "role": UserRole.marketing},
    {"email": "david.kim@connected.edu", "name": "David Kim", "role": UserRole.marketing},
    {"email": "emma.wilson@connected.edu", "name": "Emma Wilson", "role": UserRole.marketing},
    {"email": "james.rodriguez@connected.edu", "name": "James Rodriguez", "role": UserRole.marketing},
    {"email": "olivia.johnson@connected.edu", "name": "Olivia Johnson", "role": UserRole.marketing},
    # Admissions advisors
    {"email": "alex.thompson@connected.edu", "name": "Alex Thompson", "role": UserRole.admissions_advisor},
    {"email": "maya.patel@connected.edu", "name": "Maya Patel", "role": UserRole.admissions_advisor},
    {"email": "ryan.brooks@connected.edu", "name": "Ryan Brooks", "role": UserRole.admissions_advisor},
]

DEFAULT_PASSWORD = "Connected360!"


def seed():
    init_db()
    db = SessionLocal()
    try:
        created = 0
        for u in USERS:
            if not db.query(User).filter(User.email == u["email"]).first():
                db.add(User(
                    email=u["email"],
                    name=u["name"],
                    role=u["role"],
                    hashed_password=hash_password(DEFAULT_PASSWORD),
                ))
                created += 1
        db.commit()
        print(f"Seeded {created} users (skipped {len(USERS) - created} existing).")
        print(f"\nDemo credentials (password for all: {DEFAULT_PASSWORD})")
        print("Marketing users:")
        for u in USERS[:7]:
            print(f"  {u['email']}")
        print("Admissions advisors (blocked from planner):")
        for u in USERS[7:]:
            print(f"  {u['email']}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
