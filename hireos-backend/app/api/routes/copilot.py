"""Recruiter Copilot API Routes."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user, get_db
from app.services.copilot_service import process_copilot_query

router = APIRouter()


class CopilotQueryRequest(BaseModel):
    query: str = Field(..., min_length=2, description="Natural language question for Recruiter Copilot")


@router.post("/chat", summary="Chat with Recruiter Copilot AI")
async def copilot_chat(
    data: CopilotQueryRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    try:
        res = await process_copilot_query(data.query, db)
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Copilot error: {str(e)}")
