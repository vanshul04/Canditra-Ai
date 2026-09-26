"""Code Execution Assessment Intelligence API Routes."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user, get_db
from app.services.code_executor import execute_python_sandbox, analyze_code_intelligence

router = APIRouter()


class CodeExecutionRequest(BaseModel):
    code: str = Field(..., min_length=5, description="Candidate code snippet")
    language: str = Field(default="python")
    test_cases: Optional[List[Dict[str, Any]]] = Field(default_factory=list)


@router.post("/execute-code", summary="Run code in sandbox and analyze intelligence")
async def execute_code_endpoint(
    data: CodeExecutionRequest,
    _: dict = Depends(get_current_user)
):
    try:
        sample_test_cases = data.test_cases or [
            {"input": "[2, 7, 11, 15], 9", "expected_output": "[0, 1]"},
            {"input": "[3, 2, 4], 6", "expected_output": "[1, 2]"}
        ]
        exec_res = execute_python_sandbox(data.code, sample_test_cases)
        intelligence = await analyze_code_intelligence(data.code, data.language, exec_res)
        return intelligence
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Code execution error: {str(e)}")
