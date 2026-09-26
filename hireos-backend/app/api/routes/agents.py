"""AI Agent REST endpoints — Claude-powered HR intelligence."""
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from typing import Optional, List

from app.core.dependencies import get_current_user
from app.services.agents import recruitment_agent, interview_agent, assessment_agent, hiring_agent

router = APIRouter()


# ── Recruitment Agent ──────────────────────────────────────────────────────────
class RecruitmentRequest(BaseModel):
    resume_text: str = Field(..., min_length=50, description="Full text of candidate resume")
    job_description: str = Field(..., min_length=50, description="Full job description")


@router.post("/recruitment/analyze", summary="Score resume against job description")
async def run_recruitment_agent(
    data: RecruitmentRequest,
    _: dict = Depends(get_current_user),
):
    try:
        return await recruitment_agent.analyze_candidate(data.resume_text, data.job_description)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Recruitment agent error: {str(e)}",
        )


# ── Interview Agent ────────────────────────────────────────────────────────────
class QuestionGenRequest(BaseModel):
    role: str = Field(..., min_length=2)
    level: str = Field(default="Mid-Level", pattern="^(Junior|Mid-Level|Senior|Lead|Principal)$")


class InterviewEvalRequest(BaseModel):
    role: str
    level: str
    questions: List[dict]
    answers: dict  # {"1": "answer text", "2": "answer text", ...}


@router.post("/interview/generate-questions", summary="Generate AI interview questions")
async def generate_questions(
    data: QuestionGenRequest,
    _: dict = Depends(get_current_user),
):
    try:
        return await interview_agent.generate_questions(data.role, data.level)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Interview agent error: {str(e)}")


@router.post("/interview/evaluate", summary="Evaluate candidate answers with AI")
async def evaluate_interview(
    data: InterviewEvalRequest,
    _: dict = Depends(get_current_user),
):
    try:
        return await interview_agent.evaluate_interview(
            data.role, data.level, data.questions, data.answers
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Interview evaluation error: {str(e)}")


# ── Assessment Agent ───────────────────────────────────────────────────────────
VALID_TYPES = ["Coding", "System Design", "Domain Knowledge", "Logical Reasoning", "Case Study"]


class AssessmentGenRequest(BaseModel):
    role: str = Field(..., min_length=2)
    assessment_type: str = Field(default="Coding")


class GradeRequest(BaseModel):
    role: str
    assessment_type: str
    questions: List[dict]
    answers: dict  # {"1": "answer", "2": "answer", "3": "answer"}


@router.post("/assessment/generate", summary="Generate a skill assessment test")
async def generate_assessment(
    data: AssessmentGenRequest,
    _: dict = Depends(get_current_user),
):
    if data.assessment_type not in VALID_TYPES:
        raise HTTPException(400, f"assessment_type must be one of: {VALID_TYPES}")
    try:
        return await assessment_agent.generate_assessment(data.role, data.assessment_type)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Assessment generation error: {str(e)}")


@router.post("/assessment/grade", summary="Auto-grade a submitted assessment")
async def grade_assessment(
    data: GradeRequest,
    _: dict = Depends(get_current_user),
):
    try:
        return await assessment_agent.grade_submission(
            data.role, data.assessment_type, data.questions, data.answers
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Grading error: {str(e)}")


# ── Hiring Decision Agent ──────────────────────────────────────────────────────
class HiringRequest(BaseModel):
    candidate_name: str = Field(..., min_length=2)
    role: str = Field(..., min_length=2)
    experience: str
    resume_score: float = Field(..., ge=0, le=100)
    interview_score: float = Field(..., ge=0, le=100)
    assessment_score: float = Field(..., ge=0, le=100)
    hr_notes: Optional[str] = ""


@router.post("/hiring/decide", summary="Make final hiring decision")
async def hiring_decision(
    data: HiringRequest,
    _: dict = Depends(get_current_user),
):
    try:
        return await hiring_agent.make_decision(
            candidate_name=data.candidate_name,
            role=data.role,
            experience=data.experience,
            resume_score=data.resume_score,
            interview_score=data.interview_score,
            assessment_score=data.assessment_score,
            hr_notes=data.hr_notes,
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Hiring agent error: {str(e)}")


# ── Status ─────────────────────────────────────────────────────────────────────
@router.get("/status", summary="Check all agent statuses")
async def agent_status(_: dict = Depends(get_current_user)):
    return {
        "agents": [
            {"name": "Recruitment Agent",      "status": "online", "model": "claude-sonnet-4-20250514", "endpoint": "/api/v1/agents/recruitment/analyze"},
            {"name": "Interview Agent",         "status": "online", "model": "claude-sonnet-4-20250514", "endpoint": "/api/v1/agents/interview/generate-questions"},
            {"name": "Assessment Agent",        "status": "online", "model": "claude-sonnet-4-20250514", "endpoint": "/api/v1/agents/assessment/generate"},
            {"name": "Hiring Decision Agent",   "status": "online", "model": "claude-sonnet-4-20250514", "endpoint": "/api/v1/agents/hiring/decide"},
        ]
    }
