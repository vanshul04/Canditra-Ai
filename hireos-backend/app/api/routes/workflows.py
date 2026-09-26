"""Autonomous Hiring Workflow & Execution Trace API Routes."""
from fastapi import APIRouter, Depends, HTTPException
from typing import List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user, get_db
from app.services.orchestration import run_candidate_workflow, get_candidate_execution_traces

router = APIRouter()


@router.post("/candidate/{candidate_id}/run", summary="Run multi-agent hiring workflow")
async def run_workflow(
    candidate_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    try:
        res = await run_candidate_workflow(candidate_id, db)
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Workflow error: {str(e)}")


@router.get("/candidate/{candidate_id}/trace", summary="Get candidate agent decision trace")
async def get_workflow_trace(
    candidate_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    try:
        traces = await get_candidate_execution_traces(candidate_id, db)
        return {"candidate_id": candidate_id, "traces": traces}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Trace error: {str(e)}")
