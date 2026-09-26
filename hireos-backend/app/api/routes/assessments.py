"""Assessment management routes."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from app.core.dependencies import get_db, get_current_user
from app.models.assessment import Assessment, AssessmentSubmission, AssessmentType

router = APIRouter()

class AssessmentCreate(BaseModel):
    title: str
    assessment_type: AssessmentType = AssessmentType.coding
    role_target: Optional[str] = None
    duration_minutes: int = 60
    instructions: Optional[str] = None
    questions: List[dict] = []
    total_points: int = 100

class SubmissionCreate(BaseModel):
    candidate_id: str
    answers: dict
    started_at: Optional[datetime] = None

@router.post("/", status_code=201)
async def create_assessment(data: AssessmentCreate, db: AsyncSession = Depends(get_db),
                             _: dict = Depends(get_current_user)):
    a = Assessment(**data.model_dump())
    db.add(a)
    await db.commit()
    await db.refresh(a)
    return {"id": str(a.id), "title": a.title, "created_at": a.created_at}

@router.get("/{assessment_id}")
async def get_assessment(assessment_id: str, db: AsyncSession = Depends(get_db),
                          _: dict = Depends(get_current_user)):
    a = await db.get(Assessment, assessment_id)
    if not a:
        raise HTTPException(404, "Assessment not found")
    return a

@router.post("/{assessment_id}/submit", status_code=201)
async def submit_assessment(assessment_id: str, data: SubmissionCreate,
                             db: AsyncSession = Depends(get_db), _: dict = Depends(get_current_user)):
    a = await db.get(Assessment, assessment_id)
    if not a:
        raise HTTPException(404, "Assessment not found")
    sub = AssessmentSubmission(assessment_id=assessment_id, submitted_at=datetime.utcnow(), **data.model_dump())
    db.add(sub)
    await db.commit()
    await db.refresh(sub)
    return {"submission_id": str(sub.id), "status": "submitted"}

@router.get("/{assessment_id}/submissions")
async def get_submissions(assessment_id: str, db: AsyncSession = Depends(get_db),
                           _: dict = Depends(get_current_user)):
    result = await db.execute(select(AssessmentSubmission).where(AssessmentSubmission.assessment_id == assessment_id))
    return result.scalars().all()
