"""Candidate Comparison API Route."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user, get_db
from app.services.comparison_service import compare_candidates

router = APIRouter()


class CompareRequest(BaseModel):
    candidate_ids: List[str] = Field(..., min_items=1, max_items=4, description="List of candidate IDs to compare side-by-side")


@router.post("/compare", summary="Compare multiple candidates side-by-side")
async def compare_candidates_endpoint(
    data: CompareRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    try:
        res = await compare_candidates(data.candidate_ids, db)
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Comparison error: {str(e)}")
