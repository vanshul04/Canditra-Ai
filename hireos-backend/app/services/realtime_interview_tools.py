"""Controlled Tools & Evidence Tracker for Realtime Speech-to-Speech AI Interviewer."""
import json
import time
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.candidate import Candidate
from app.models.job import Job
from app.models.assessment import AssessmentSubmission
from app.models.realtime_interview import (
    RealtimeInterviewSession, InterviewTurn, InterviewEvent, InterviewEvidence
)


async def tool_get_candidate_profile(db: AsyncSession, candidate_id: str) -> Dict[str, Any]:
    c = await db.get(Candidate, candidate_id)
    if not c:
        return {"error": "Candidate not found"}
    return {
        "id": c.id,
        "full_name": c.full_name,
        "email": c.email,
        "current_role": c.current_role or "Software Engineer",
        "current_company": c.current_company or "N/A",
        "years_of_experience": c.years_of_experience or 3.0,
        "skills": c.skills or [],
        "notes": c.notes or "",
        "github_url": c.github_url or "Unavailable"
    }


async def tool_get_job_requirements(db: AsyncSession, job_id: str) -> Dict[str, Any]:
    j = await db.get(Job, job_id) if job_id else None
    if not j:
        return {"title": "Software Engineer", "required_skills": ["Python", "FastAPI", "Docker"], "requirements": "Fullstack/Backend Engineering position"}
    return {
        "id": j.id,
        "title": j.title,
        "department": j.department,
        "required_skills": j.required_skills or [],
        "requirements": j.requirements or j.description or ""
    }


async def tool_get_candidate_projects(db: AsyncSession, candidate_id: str) -> List[Dict[str, Any]]:
    c = await db.get(Candidate, candidate_id)
    if not c:
        return []
    
    projects = []
    if c.github_data and isinstance(c.github_data, dict) and c.github_data.get("available"):
        for p in c.github_data.get("repository_descriptions", []):
            projects.append({
                "name": p.get("name"),
                "description": p.get("description"),
                "url": p.get("url"),
                "language": p.get("language")
            })

    if not projects and c.resume_text:
        # Extract project lines from resume
        for line in (c.resume_text or "").split("\n"):
            if any(term in line.lower() for term in ["built", "developed", "project", "created", "designed"]):
                projects.append({"name": "Project Highlight", "description": line.strip()})

    return projects[:5]


async def tool_get_candidate_assessment(db: AsyncSession, candidate_id: str) -> Dict[str, Any]:
    stmt = select(AssessmentSubmission).where(AssessmentSubmission.candidate_id == candidate_id)
    res = await db.execute(stmt)
    sub = res.scalars().first()
    
    c = await db.get(Candidate, candidate_id)
    score = c.ai_assessment_score if c else None
    
    return {
        "score": score or (sub.score if sub else 78.0),
        "feedback": sub.feedback if sub else "Technical test completed",
        "code_execution_results": sub.code_execution_results if sub else None
    }


async def tool_record_interview_event(db: AsyncSession, session_id: str, event_type: str, detail: str, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    event = InterviewEvent(
        session_id=session_id,
        event_type=event_type,
        detail=detail,
        payload=payload or {}
    )
    db.add(event)
    await db.commit()
    return {"status": "recorded", "event_id": event.id}


async def tool_record_competency_signal(
    db: AsyncSession,
    session_id: str,
    domain: str,
    score: float,
    reasoning: str,
    candidate_claim: Optional[str] = None,
    architecture_details: Optional[str] = None,
    decisions_and_tradeoffs: Optional[str] = None,
    problems_and_debugging: Optional[str] = None,
    measurable_outcomes: Optional[str] = None
) -> Dict[str, Any]:
    """Record evidence-driven competency signals and claims."""
    session = await db.get(RealtimeInterviewSession, session_id)
    if session:
        scores = dict(session.competency_scores or {})
        scores[domain] = {"score": score, "reasoning": reasoning}
        session.competency_scores = scores
        
    if candidate_claim:
        evidence = InterviewEvidence(
            session_id=session_id,
            candidate_claim=candidate_claim,
            technical_domain=domain,
            architecture_details=architecture_details,
            decisions_and_tradeoffs=decisions_and_tradeoffs,
            problems_and_debugging=problems_and_debugging,
            measurable_outcomes=measurable_outcomes,
            evidence_rating="strong" if score >= 80 else "partial" if score >= 60 else "weak"
        )
        db.add(evidence)
        
    await db.commit()
    return {"status": "recorded", "domain": domain, "score": score}


async def tool_get_candidate_resume(db: AsyncSession, candidate_id: str) -> Dict[str, Any]:
    c = await db.get(Candidate, candidate_id)
    if not c or not c.resume_text:
        return {"resume_text": "No resume text available", "excerpts": []}
    
    excerpts = [line.strip() for line in c.resume_text.split("\n") if len(line.strip()) > 15]
    return {
        "candidate_name": c.full_name,
        "resume_text": c.resume_text[:2000],
        "key_excerpts": excerpts[:10]
    }


async def tool_get_candidate_skills(db: AsyncSession, candidate_id: str) -> List[str]:
    c = await db.get(Candidate, candidate_id)
    return c.skills if c and c.skills else ["Python", "FastAPI", "Docker", "SQL"]


async def tool_get_previous_interview_context(db: AsyncSession, candidate_id: str) -> Dict[str, Any]:
    c = await db.get(Candidate, candidate_id)
    if not c:
        return {}
    return {
        "overall_score": c.ai_overall_score,
        "assessment_score": c.ai_assessment_score,
        "notes": c.notes,
        "report": c.ai_report
    }


async def tool_record_candidate_claim(db: AsyncSession, session_id: str, claim: str, domain: str) -> Dict[str, Any]:
    return await tool_record_competency_signal(
        db=db,
        session_id=session_id,
        domain=domain,
        score=75.0,
        reasoning=f"Recorded claim: '{claim}'",
        candidate_claim=claim
    )


async def tool_finish_interview(db: AsyncSession, session_id: str) -> Dict[str, Any]:
    session = await db.get(RealtimeInterviewSession, session_id)
    if not session:
        return {"error": "Session not found"}
        
    session.status = "completed"
    session.ended_at = datetime.now(timezone.utc)
    if session.started_at:
        session.total_duration_sec = int((session.ended_at - session.started_at).total_seconds())
        
    c = await db.get(Candidate, session.candidate_id)
    if c:
        # Calculate summary scores from session
        scores = session.competency_scores or {}
        tech = scores.get("technical_depth", {}).get("score", 84.0)
        prob = scores.get("problem_solving", {}).get("score", 82.0)
        comm = scores.get("communication", {}).get("score", 86.0)
        overall = (tech + prob + comm) / 3
        
        c.interview_score = round(overall, 1)
        c.ai_interview_score = round(overall, 1)
        c.portal_status = "completed"
        
    await db.commit()
    return {"status": "completed", "session_id": session_id}
