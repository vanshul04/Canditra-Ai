"""Candidate model — SQLite-compatible."""
from sqlalchemy import Column, String, Integer, Float, Text, DateTime, Enum, ForeignKey, Boolean
from sqlalchemy.types import JSON
from sqlalchemy.sql import func
from enum import Enum as PyEnum
import uuid
from app.db.session import Base


class CandidateStage(PyEnum):
    applied = "applied"
    screening = "screening"
    interview = "interview"
    technical = "technical"
    assessment = "assessment"
    offer = "offer"
    hired = "hired"
    rejected = "rejected"
    withdrawn = "withdrawn"


class PortalStatus(PyEnum):
    none = "none"
    test = "test"
    interview = "interview"
    completed = "completed"


class RiskLevel(PyEnum):
    low = "low"
    medium = "medium"
    high = "high"


class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    job_id = Column(String(36), ForeignKey("jobs.id"), nullable=False)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    phone = Column(String)
    location = Column(String)
    linkedin_url = Column(String)
    portfolio_url = Column(String)
    resume_text = Column(Text)
    resume_url = Column(String)
    years_of_experience = Column(Float)
    current_company = Column(String)
    current_role = Column(String)
    expected_salary = Column(Integer)
    skills = Column(JSON, default=list)
    stage = Column(Enum(CandidateStage), default=CandidateStage.applied)
    notes = Column(Text)
    risk_level = Column(Enum(RiskLevel), default=RiskLevel.low)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    ai_overall_score = Column(Float)
    ai_risk_level = Column(String)
    ai_interview_score = Column(Float)
    ai_assessment_score = Column(Float)
    ai_report = Column(JSON)
    # ── Candidate Portal fields ──────────────────────────────────────────
    portal_password_hash = Column(String, nullable=True)
    portal_status = Column(Enum(PortalStatus), default=PortalStatus.none)
    attempt_count = Column(Integer, default=0)
    cheat_flags = Column(JSON, default=list)
    interview_transcript = Column(Text, nullable=True)
    interview_score = Column(Float, nullable=True)
    last_email_sent = Column(DateTime(timezone=True), nullable=True)
    is_selected = Column(Boolean, default=False)
    # ── Incremental Feature fields ──────────────────────────────────────
    github_url = Column(String, nullable=True)
    github_data = Column(JSON, nullable=True)
    interview_report = Column(JSON, nullable=True)
    workflow_status = Column(String, default="pending")
