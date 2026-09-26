"""Interview model — SQLite-compatible."""
from sqlalchemy import Column, String, Float, Text, DateTime, Enum, ForeignKey
from sqlalchemy.sql import func
from enum import Enum as PyEnum
import uuid
from app.db.session import Base


class InterviewStatus(PyEnum):
    scheduled = "scheduled"
    completed = "completed"
    cancelled = "cancelled"


class InterviewType(PyEnum):
    phone = "phone"
    onsite = "onsite"
    video = "video"
    ai_automated = "ai_automated"


class Interview(Base):
    __tablename__ = "interviews"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    candidate_id = Column(String(36), ForeignKey("candidates.id"), nullable=False)
    job_id = Column(String(36), ForeignKey("jobs.id"), nullable=False)
    scheduled_at = Column(DateTime, nullable=False)
    status = Column(Enum(InterviewStatus), default=InterviewStatus.scheduled)
    type = Column(Enum(InterviewType), default=InterviewType.phone)
    interviewer_name = Column(String)
    notes = Column(Text)
    score = Column(Float)
    completed_at = Column(DateTime)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
