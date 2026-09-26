"""Recruiter Copilot Service — Grounded LLM Assistant with Tool Execution."""
import json
import httpx
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, func

from app.core.config import settings
from app.models.candidate import Candidate
from app.models.job import Job
from app.models.assessment import AssessmentSubmission
from app.models.interview import Interview


async def tool_search_candidates(db: AsyncSession, skills: Optional[List[str]] = None, stage: Optional[str] = None, query: Optional[str] = None) -> List[Dict[str, Any]]:
    stmt = select(Candidate)
    if stage:
        stmt = stmt.where(Candidate.stage == stage)
    result = await db.execute(stmt)
    candidates = result.scalars().all()
    
    output = []
    for c in candidates:
        matches = True
        c_skills = [s.lower() for s in (c.skills or [])]
        c_resume = (c.resume_text or "").lower()
        
        if skills:
            for s in skills:
                sl = s.lower()
                if sl not in c_skills and sl not in c_resume:
                    matches = False
                    break
        if query:
            ql = query.lower()
            if ql not in c.full_name.lower() and ql not in (c.current_role or "").lower() and ql not in c_resume:
                matches = False
                
        if matches:
            output.append({
                "id": c.id,
                "full_name": c.full_name,
                "email": c.email,
                "stage": getattr(c.stage, "value", c.stage),
                "skills": c.skills or [],
                "overall_score": c.ai_overall_score,
                "current_role": c.current_role,
                "experience_years": c.years_of_experience
            })
    return output


async def tool_get_candidate(db: AsyncSession, identifier: str) -> Optional[Dict[str, Any]]:
    stmt = select(Candidate).where(or_(Candidate.id == identifier, Candidate.full_name.ilike(f"%{identifier}%")))
    result = await db.execute(stmt)
    c = result.scalars().first()
    if not c:
        return None
    return {
        "id": c.id,
        "full_name": c.full_name,
        "email": c.email,
        "stage": getattr(c.stage, "value", c.stage),
        "skills": c.skills or [],
        "overall_score": c.ai_overall_score,
        "assessment_score": c.ai_assessment_score or c.ai_overall_score,
        "interview_score": c.ai_interview_score or c.interview_score,
        "risk_level": c.ai_risk_level or getattr(c.risk_level, "value", c.risk_level),
        "notes": c.notes,
        "github_url": c.github_url
    }


async def tool_get_candidate_scores(db: AsyncSession, identifier: str) -> Optional[Dict[str, Any]]:
    c_info = await tool_get_candidate(db, identifier)
    if not c_info:
        return None
    return {
        "candidate": c_info["full_name"],
        "id": c_info["id"],
        "overall_score": c_info["overall_score"],
        "assessment_score": c_info["assessment_score"],
        "interview_score": c_info["interview_score"],
        "risk_level": c_info["risk_level"]
    }


async def tool_get_job_requirements(db: AsyncSession, identifier: str) -> Optional[Dict[str, Any]]:
    stmt = select(Job).where(or_(Job.id == identifier, Job.title.ilike(f"%{identifier}%")))
    result = await db.execute(stmt)
    j = result.scalars().first()
    if not j:
        return None
    return {
        "id": j.id,
        "title": j.title,
        "department": j.department,
        "required_skills": j.required_skills or [],
        "requirements": j.requirements
    }


async def tool_get_pipeline_status(db: AsyncSession) -> Dict[str, Any]:
    stmt = select(Candidate)
    result = await db.execute(stmt)
    candidates = result.scalars().all()
    
    stages = {}
    for c in candidates:
        st = getattr(c.stage, "value", c.stage) or "applied"
        stages[st] = stages.get(st, 0) + 1
        
    return {
        "total_candidates": len(candidates),
        "stage_breakdown": stages
    }


SYSTEM_PROMPT = """You are the Canditra Recruiter Copilot, an intelligent HR assistant.
Answer recruiter queries concisely and directly using ONLY the provided database ground truth.

Available DB tools already retrieved:
- search_candidates
- get_candidate
- get_pipeline_status
- get_job_requirements

When providing candidate details or pipeline status, present them clearly with candidate names, scores, stages, and bullet points. Never fabricate candidate records.
"""


async def process_copilot_query(query: str, db: AsyncSession) -> Dict[str, Any]:
    q_lower = query.lower()
    tool_used = None
    retrieved_data = None

    # Step 1: Tool Selection Heuristic / Retrieval
    if "python" in q_lower or "fastapi" in q_lower or "react" in q_lower or "skill" in q_lower or "show candidates with" in q_lower:
        tool_used = "search_candidates"
        skills = []
        for s in ["python", "fastapi", "react", "javascript", "docker", "aws", "node.js"]:
            if s in q_lower:
                skills.append(s)
        retrieved_data = await tool_search_candidates(db, skills=skills if skills else None)

    elif "waiting for interview" in q_lower or "interview" in q_lower and "stage" in q_lower:
        tool_used = "search_candidates"
        retrieved_data = await tool_search_candidates(db, stage="interview")

    elif "pipeline" in q_lower or "status" in q_lower or "overview" in q_lower:
        tool_used = "get_pipeline_status"
        retrieved_data = await tool_get_pipeline_status(db)

    elif "compare" in q_lower:
        tool_used = "compare_candidates"
        retrieved_data = await tool_search_candidates(db)

    elif "why" in q_lower or "explain" in q_lower or "score" in q_lower or "summarize" in q_lower or "missing" in q_lower:
        tool_used = "get_candidate"
        # Find match by candidates in DB
        all_c = await tool_search_candidates(db)
        matched_c = None
        for c in all_c:
            if c["full_name"].lower() in q_lower:
                matched_c = c
                break
        if not matched_c and all_c:
            matched_c = all_c[0]  # default to top candidate if query asks "why this candidate"
        retrieved_data = matched_c

    else:
        tool_used = "search_candidates"
        retrieved_data = await tool_search_candidates(db)

    # Step 2: Call LLM with retrieved data context
    prompt = f"User Question: {query}\n\nRetrieved Database Context:\n{json.dumps(retrieved_data, default=str, indent=2)}"

    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            resp = await client.post(
                f"{settings.GROQ_BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.GROQ_API_KEY}",
                    "Content-Type": "application/json"
                },
                json={
                    "model": settings.GROQ_MODEL,
                    "max_tokens": 1000,
                    "messages": [
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": prompt}
                    ]
                }
            )
            resp.raise_for_status()
            answer = resp.json()["choices"][0]["message"]["content"]
        except Exception as e:
            # Fallback answer generation if LLM fails
            answer = f"Found relevant database entries for your query: {json.dumps(retrieved_data, default=str)}"

    return {
        "query": query,
        "answer": answer,
        "tool_used": tool_used,
        "grounded_data": retrieved_data
    }
