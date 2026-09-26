"""Job model — SQLite-compatible."""
from sqlalchemy import Column, String, Integer, Text, Boolean, DateTime, Enum
from sqlalchemy.types import JSON
from sqlalchemy.sql import func
from enum import Enum as PyEnum
import uuid
from app.db.session import Base


class JobStatus(PyEnum):
    open = "open"
    closed = "closed"
    draft = "draft"


class JobType(PyEnum):
    full_time = "full_time"
    part_time = "part_time"
    contract = "contract"
    internship = "internship"


class Job(Base):
    __tablename__ = "jobs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    title = Column(String, nullable=False)
    department = Column(String, nullable=False)
    location = Column(String)
    job_type = Column(Enum(JobType), nullable=False, default=JobType.full_time)
    status = Column(Enum(JobStatus), nullable=False, default=JobStatus.open)
    description = Column(Text)
    requirements = Column(Text)
    salary_min = Column(Integer)
    salary_max = Column(Integer)
    headcount = Column(Integer, default=1)
    is_remote = Column(Boolean, default=False)
    required_skills = Column(JSON, default=list)
    closes_at = Column(DateTime)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
