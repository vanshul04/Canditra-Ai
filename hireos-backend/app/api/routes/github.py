"""GitHub Intelligence API Routes."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user, get_db
from app.models.candidate import Candidate
from app.services.github_service import analyze_github_profile

router = APIRouter()


class GitHubAnalyzeRequest(BaseModel):
    github_url: str = Field(..., min_length=2, description="GitHub username or public profile URL")


@router.post("/candidates/{candidate_id}/github", summary="Analyze candidate GitHub intelligence")
async def analyze_candidate_github(
    candidate_id: str,
    data: GitHubAnalyzeRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    candidate = await db.get(Candidate, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    result = await analyze_github_profile(data.github_url)
    
    candidate.github_url = data.github_url
    candidate.github_data = result
    await db.commit()

    return {
        "candidate_id": candidate_id,
        "github_url": data.github_url,
        "github_intelligence": result
    }


@router.get("/candidates/{candidate_id}/github", summary="Get stored GitHub intelligence")
async def get_candidate_github(
    candidate_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    candidate = await db.get(Candidate, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    if candidate.github_data:
        return {
            "candidate_id": candidate_id,
            "github_url": candidate.github_url,
            "github_intelligence": candidate.github_data
        }

    if candidate.github_url:
        result = await analyze_github_profile(candidate.github_url)
        candidate.github_data = result
        await db.commit()
        return {
            "candidate_id": candidate_id,
            "github_url": candidate.github_url,
            "github_intelligence": result
        }

    return {
        "candidate_id": candidate_id,
        "github_url": None,
        "github_intelligence": {
            "available": False,
            "error_message": "GitHub data unavailable",
            "reason": "No GitHub profile URL linked for this candidate"
        }
    }
