from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.models import AuditLog


def log(
    db: Session,
    user_id: str,
    action: str,
    entity_type: str,
    entity_id: str,
    metadata: dict | None = None,
) -> AuditLog:
    entry = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        log_metadata=metadata or {},
        timestamp=datetime.now(timezone.utc),
    )
    db.add(entry)
    db.commit()
    return entry
