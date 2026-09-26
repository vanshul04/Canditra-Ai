"""Interview scheduling and evaluation routes."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.core.dependencies import get_db, get_current_user
from app.models.interview import Interview, InterviewStatus, InterviewType

router = APIRouter()

class InterviewCreate(BaseModel):
    candidate_id: str
    job_id: str
    interview_type: InterviewType = InterviewType.ai_automated
    scheduled_at: datetime
    duration_minutes: int = 60
    meeting_link: Optional[str] = None

class InterviewOut(BaseModel):
    id: str
    candidate_id: str
    job_id: str
    type: InterviewType
    status: InterviewStatus
    scheduled_at: datetime
    score: Optional[float]
    notes: Optional[str]
    created_at: Optional[datetime]
    class Config:
        from_attributes = True

@router.post("/", response_model=InterviewOut, status_code=201)
async def schedule_interview(data: InterviewCreate, db: AsyncSession = Depends(get_db),
                              _: dict = Depends(get_current_user)):
    interview = Interview(
        candidate_id=data.candidate_id,
        job_id=data.job_id,
        type=data.interview_type,
        scheduled_at=data.scheduled_at,
    )
    db.add(interview)
    await db.commit()
    await db.refresh(interview)
    return interview

@router.get("/candidate/{candidate_id}")
async def get_candidate_interviews(candidate_id: str, db: AsyncSession = Depends(get_db),
                                    _: dict = Depends(get_current_user)):
    result = await db.execute(select(Interview).where(Interview.candidate_id == candidate_id))
    return result.scalars().all()

@router.patch("/{interview_id}/complete")
async def complete_interview(interview_id: str,
                              scores: dict, db: AsyncSession = Depends(get_db),
                              _: dict = Depends(get_current_user)):
    iv = await db.get(Interview, interview_id)
    if not iv:
        raise HTTPException(404, "Interview not found")
    iv.status = InterviewStatus.completed
    iv.completed_at = datetime.utcnow()
    for k, v in scores.items():
        if hasattr(iv, k):
            setattr(iv, k, v)
    await db.commit()
    await db.refresh(iv)
    return iv
