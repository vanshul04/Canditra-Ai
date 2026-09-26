"""Additive recruiter-only Candidate Twin endpoints."""
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user, get_db
from app.models.assessment import Assessment, AssessmentSubmission
from app.models.candidate import Candidate
from app.models.interview import Interview
from app.models.job import Job
from app.schemas.candidate_twin import CandidateTwin, SimulationRequest, SimulationResult
from app.services.candidate_twin import build_twin, simulate
from app.services.agents.candidate_twin_agent import enrich_twin

router = APIRouter()


async def require_recruiter(user: dict = Depends(get_current_user)):
    # Extend, never weaken, the existing JWT guard for this sensitive read model.
    if user.get("role") not in {"admin", "recruiter", "hr_manager"} or user.get("type") != "access":
        raise HTTPException(403, "Recruiter access token required")
    return user


async def load_twin(candidate_id: str, db: AsyncSession):
    candidate = await db.get(Candidate, candidate_id)
    if candidate is None:
        raise HTTPException(404, "Candidate not found")
    job = await db.get(Job, candidate.job_id)
    submissions = (await db.execute(
        select(AssessmentSubmission, Assessment)
        .outerjoin(Assessment, Assessment.id == AssessmentSubmission.assessment_id)
        .where(AssessmentSubmission.candidate_id == candidate_id)
        .order_by(AssessmentSubmission.created_at, AssessmentSubmission.id)
    )).all()
    interviews = (await db.execute(
        select(Interview).where(Interview.candidate_id == candidate_id)
        .order_by(Interview.created_at, Interview.id)
    )).scalars().all()
    return build_twin(candidate, job, submissions, interviews)


@router.get("/{candidate_id}/twin", response_model=CandidateTwin)
async def get_twin(candidate_id: str, response: Response, db: AsyncSession = Depends(get_db),
                   _: dict = Depends(require_recruiter)):
    response.headers["Cache-Control"] = "no-store"
    return await load_twin(candidate_id, db)


@router.post("/{candidate_id}/twin/enrich", response_model=CandidateTwin)
async def enrich(candidate_id: str, response: Response, db: AsyncSession = Depends(get_db),
                 _: dict = Depends(require_recruiter)):
    response.headers["Cache-Control"] = "no-store"
    return await enrich_twin(await load_twin(candidate_id, db))


@router.post("/{candidate_id}/twin/simulate", response_model=SimulationResult)
async def simulate_skills(candidate_id: str, data: SimulationRequest, response: Response,
                          db: AsyncSession = Depends(get_db), _: dict = Depends(require_recruiter)):
    response.headers["Cache-Control"] = "no-store"
    twin = await load_twin(candidate_id, db)
    try:
        return simulate(twin, data.skills)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
