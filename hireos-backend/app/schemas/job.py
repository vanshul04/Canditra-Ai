from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from app.models.job import JobStatus, JobType


class JobCreate(BaseModel):
    title: str
    department: str
    location: Optional[str] = None
    job_type: JobType = JobType.full_time
    description: str
    requirements: Optional[str] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    headcount: int = 1
    is_remote: bool = False
    required_skills: List[str] = []
    closes_at: Optional[datetime] = None


class JobUpdate(BaseModel):
    title: Optional[str] = None
    department: Optional[str] = None
    location: Optional[str] = None
    job_type: Optional[JobType] = None
    status: Optional[JobStatus] = None
    description: Optional[str] = None
    requirements: Optional[str] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    headcount: Optional[int] = None
    is_remote: Optional[bool] = None
    required_skills: Optional[List[str]] = None
    closes_at: Optional[datetime] = None


class JobOut(BaseModel):
    id: str
    title: str
    department: str
    location: Optional[str]
    job_type: JobType
    status: JobStatus
    description: str
    salary_min: Optional[int]
    salary_max: Optional[int]
    headcount: int
    is_remote: bool
    required_skills: List[str]
    created_at: Optional[datetime]

    class Config:
        from_attributes = True
