"""Assessment and Submission models."""
from sqlalchemy import Column, String, Integer, Text, DateTime, Enum, ForeignKey
from sqlalchemy.types import JSON
from sqlalchemy.sql import func
from enum import Enum as PyEnum
import uuid
from app.db.session import Base


class AssessmentType(PyEnum):
    coding = "coding"
    system_design = "system_design"
    domain_knowledge = "domain_knowledge"
    logical_reasoning = "logical_reasoning"
    case_study = "case_study"


class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    title = Column(String, nullable=False)
    assessment_type = Column(Enum(AssessmentType), default=AssessmentType.coding)
    role_target = Column(String)
    duration_minutes = Column(Integer, default=60)
    instructions = Column(Text)
    questions = Column(JSON, default=list)
    total_points = Column(Integer, default=100)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AssessmentSubmission(Base):
    __tablename__ = "assessment_submissions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    assessment_id = Column(String(36), ForeignKey("assessments.id"), nullable=False)
    candidate_id = Column(String(36), nullable=False)
    answers = Column(JSON, default=dict)
    score = Column(Integer)
    feedback = Column(Text)
    started_at = Column(DateTime)
    submitted_at = Column(DateTime)
    graded_at = Column(DateTime)
    code_execution_results = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
