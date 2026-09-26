from pydantic import BaseModel
from typing import Optional, List, Any
from datetime import datetime
import uuid
from app.models.candidate import CandidateStage, RiskLevel, PortalStatus


class CandidateCreate(BaseModel):
    job_id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    resume_text: Optional[str] = None
    resume_url: Optional[str] = None
    years_of_experience: Optional[float] = None
    current_company: Optional[str] = None
    current_role: Optional[str] = None
    expected_salary: Optional[int] = None
    skills: List[str] = []
    ai_report: Optional[dict] = None


class CandidateUpdate(BaseModel):
    stage: Optional[CandidateStage] = None
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    resume_text: Optional[str] = None
    resume_url: Optional[str] = None
    years_of_experience: Optional[float] = None
    current_company: Optional[str] = None
    current_role: Optional[str] = None
    expected_salary: Optional[int] = None
    skills: Optional[List[str]] = None
    notes: Optional[str] = None
    ai_overall_score: Optional[float] = None
    ai_risk_level: Optional[str] = None
    ai_interview_score: Optional[float] = None
    ai_assessment_score: Optional[float] = None
    ai_report: Optional[dict] = None
    last_email_sent: Optional[datetime] = None
    is_selected: Optional[bool] = None


class CandidateOut(BaseModel):
    id: str
    job_id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    resume_text: Optional[str] = None
    years_of_experience: Optional[float] = None
    current_company: Optional[str] = None
    current_role: Optional[str] = None
    expected_salary: Optional[int] = None
    skills: List[str]
    stage: CandidateStage
    notes: Optional[str]
    created_at: Optional[datetime]
    ai_overall_score: Optional[float] = None
    ai_risk_level: Optional[str] = None
    ai_interview_score: Optional[float] = None
    ai_assessment_score: Optional[float] = None
    ai_report: Optional[dict] = None
    # Portal fields
    portal_status: Optional[str] = None
    attempt_count: Optional[int] = 0
    cheat_flags: Optional[List[Any]] = []
    interview_score: Optional[float] = None
    interview_transcript: Optional[str] = None
    last_email_sent: Optional[datetime] = None
    is_selected: Optional[bool] = False

    class Config:
        from_attributes = True
