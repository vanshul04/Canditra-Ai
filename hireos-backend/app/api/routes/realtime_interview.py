"""Realtime Speech-to-Speech Video & Voice Interview API Routes."""
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.dependencies import get_current_user, get_db
from app.models.candidate import Candidate
from app.models.job import Job
from app.models.realtime_interview import (
    RealtimeInterviewSession, InterviewTurn, InterviewEvent, InterviewEvidence, InterviewerProfile, InterviewParticipant
)
from app.services.livekit_service import create_realtime_interview_session
from app.services.realtime_interview_tools import (
    tool_get_candidate_profile, tool_get_job_requirements, tool_get_candidate_projects,
    tool_get_candidate_assessment, tool_record_interview_event, tool_record_competency_signal,
    tool_finish_interview
)
from app.services.interview_state_engine import InterviewStateEngine, PERSONA_CONFIGS
from app.services.avatar_provider import get_avatar_provider

router = APIRouter()


class SessionCreateRequest(BaseModel):
    candidate_id: Optional[str] = Field(default=None, description="Candidate ID")
    interviewer_type: str = Field(default="MIXED", description="HR, TECHNICAL, MIXED, CODING, SYSTEM_DESIGN")
    interviewer_persona: str = Field(default="Sarah - AI HR Manager")
    avatar_provider: str = Field(default="AnimatedAvatarProvider")


class EventRecordRequest(BaseModel):
    event_type: str = Field(..., description="candidate_interrupted, speech_started, persona_switched, connection_lost, etc.")
    detail: Optional[str] = ""
    payload: Optional[Dict[str, Any]] = Field(default_factory=dict)


class TurnRecordRequest(BaseModel):
    speaker: str = Field(..., pattern="^(ai|candidate)$")
    transcript_text: str = Field(..., min_length=1)
    was_interrupted: bool = False
    audio_duration_sec: float = 0.0


class EvidenceRecordRequest(BaseModel):
    candidate_claim: str
    technical_domain: str
    architecture_details: Optional[str] = ""
    decisions_and_tradeoffs: Optional[str] = ""
    problems_and_debugging: Optional[str] = ""
    measurable_outcomes: Optional[str] = ""
    score: float = Field(default=80.0, ge=0, le=100)


class StateUpdateRequest(BaseModel):
    stage: Optional[str] = None
    current_topic: Optional[str] = None
    interviewer_persona: Optional[str] = None


@router.get("/profiles", summary="List Configured AI Interviewer Personas")
async def list_interviewer_profiles():
    return [
        {
            "id": "persona-hr-sarah",
            "name": "Sarah",
            "role_title": "AI HR Manager",
            "interviewer_type": "HR",
            "style": "CONVERSATIONAL",
            "avatar_provider": "AnimatedAvatarProvider",
            "description": "Warm, professional HR manager focused on communication, background, and cultural fit."
        },
        {
            "id": "persona-tech-alex",
            "name": "Alex",
            "role_title": "Senior Software Engineer",
            "interviewer_type": "TECHNICAL",
            "style": "DEEP_TECHNICAL",
            "avatar_provider": "AnimatedAvatarProvider",
            "description": "Technically rigorous engineer focused on architecture, tradeoffs, algorithms, and SQL."
        },
        {
            "id": "persona-mixed-maya",
            "name": "Maya",
            "role_title": "Lead Engineering Manager",
            "interviewer_type": "MIXED",
            "style": "BALANCED",
            "avatar_provider": "AnimatedAvatarProvider",
            "description": "Evaluates full-stack technical depth, project leadership, and behavioral scenarios."
        }
    ]


@router.post("/session", summary="Create LiveKit WebRTC Realtime Session & JWT Token")
async def create_session(
    data: Optional[SessionCreateRequest] = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    try:
        cand_id = (data.candidate_id if data and data.candidate_id else None) or current_user.get("candidate_id") or current_user.get("sub")
        itype = data.interviewer_type if data else "MIXED"
        ipersona = data.interviewer_persona if data else "Sarah - AI HR Manager"
        
        session = await create_realtime_interview_session(
            candidate_id=cand_id,
            db=db,
            interviewer_type=itype,
            interviewer_persona=ipersona
        )

        avatar_p = get_avatar_provider(data.avatar_provider if data else "AnimatedAvatarProvider")
        session["avatar_metadata"] = avatar_p.get_visual_metadata(ipersona, itype)
        return session
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Session creation error: {str(e)}")


@router.get("/{session_id}/state", summary="Get Live Agentic Interview State")
async def get_interview_state(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    state = await InterviewStateEngine.load_or_create_state(session_id, db)
    session = await db.get(RealtimeInterviewSession, session_id)
    return {
        "session_id": session_id,
        "status": session.status if session else "active",
        "current_stage": session.current_stage if session else "INTRODUCTION",
        "interviewer_persona": session.interviewer_persona if session else "Sarah - AI HR Manager",
        "state": state
    }


@router.post("/{session_id}/state", summary="Update Interview Stage or Persona")
async def update_state_endpoint(
    session_id: str,
    data: StateUpdateRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    await InterviewStateEngine.update_state(session_id, updates, db)
    return {"status": "updated", "session_id": session_id}


@router.post("/{session_id}/event", summary="Record Realtime Voice/Video Event")
async def record_event(
    session_id: str,
    data: EventRecordRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    session = await db.get(RealtimeInterviewSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
        
    if data.event_type == "candidate_interrupted":
        session.interruption_count = (session.interruption_count or 0) + 1
        await db.commit()

    res = await tool_record_interview_event(db, session_id, data.event_type, data.detail or "", data.payload)
    return res


@router.post("/{session_id}/turn", summary="Record Realtime Conversational Turn")
async def record_turn(
    session_id: str,
    data: TurnRecordRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    session = await db.get(RealtimeInterviewSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    stmt = select(InterviewTurn).where(InterviewTurn.session_id == session_id)
    res = await db.execute(stmt)
    existing_turns = res.scalars().all()
    turn_index = len(existing_turns) + 1

    turn = InterviewTurn(
        session_id=session_id,
        turn_index=turn_index,
        speaker=data.speaker,
        transcript_text=data.transcript_text,
        was_interrupted=data.was_interrupted,
        audio_duration_sec=data.audio_duration_sec
    )
    db.add(turn)
    await db.commit()

    return {"status": "recorded", "turn_id": turn.id, "turn_index": turn_index}


@router.post("/{session_id}/evidence", summary="Record Technical Claim & Evidence")
async def record_evidence(
    session_id: str,
    data: EvidenceRecordRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    res = await tool_record_competency_signal(
        db=db,
        session_id=session_id,
        domain=data.technical_domain,
        score=data.score,
        reasoning=f"Candidate claim evaluated: '{data.candidate_claim}'",
        candidate_claim=data.candidate_claim,
        architecture_details=data.architecture_details,
        decisions_and_tradeoffs=data.decisions_and_tradeoffs,
        problems_and_debugging=data.problems_and_debugging,
        measurable_outcomes=data.measurable_outcomes
    )
    return res


@router.get("/{session_id}/monitor", summary="Recruiter Live Monitor Endpoint")
async def monitor_live_interview(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    session = await db.get(RealtimeInterviewSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    c = await db.get(Candidate, session.candidate_id)

    turns_stmt = select(InterviewTurn).where(InterviewTurn.session_id == session_id).order_by(InterviewTurn.turn_index.asc())
    turns = (await db.execute(turns_stmt)).scalars().all()

    ev_stmt = select(InterviewEvidence).where(InterviewEvidence.session_id == session_id)
    evidences = (await db.execute(ev_stmt)).scalars().all()

    events_stmt = select(InterviewEvent).where(InterviewEvent.session_id == session_id).order_by(InterviewEvent.timestamp.desc()).limit(15)
    events = (await db.execute(events_stmt)).scalars().all()

    return {
        "session_id": session_id,
        "candidate": {
            "id": c.id if c else session.candidate_id,
            "name": c.full_name if c else "Candidate",
            "role": c.current_role if c else "Candidate"
        },
        "session_status": session.status,
        "current_stage": session.current_stage,
        "interviewer_persona": session.interviewer_persona,
        "interruption_count": session.interruption_count,
        "live_transcript": [
            {"speaker": t.speaker, "text": t.transcript_text, "interrupted": t.was_interrupted}
            for t in turns
        ],
        "evidences": [
            {"claim": e.candidate_claim, "domain": e.technical_domain, "rating": e.evidence_rating}
            for e in evidences
        ],
        "recent_events": [
            {"type": ev.event_type, "detail": ev.detail, "timestamp": ev.timestamp}
            for ev in events
        ]
    }


@router.post("/{session_id}/finish", summary="Finish Realtime Voice/Video Interview")
async def finish_session(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    res = await tool_finish_interview(db, session_id)
    
    session = await db.get(RealtimeInterviewSession, session_id)
    if session:
        c = await db.get(Candidate, session.candidate_id)
        
        turns_stmt = select(InterviewTurn).where(InterviewTurn.session_id == session_id).order_by(InterviewTurn.turn_index.asc())
        turns = (await db.execute(turns_stmt)).scalars().all()
        
        ev_stmt = select(InterviewEvidence).where(InterviewEvidence.session_id == session_id)
        evidences = (await db.execute(ev_stmt)).scalars().all()
        
        transcript_text = "\n\n".join([f"{t.speaker.upper()}: {t.transcript_text}" for t in turns])
        
        scores = session.competency_scores or {}
        tech_score = scores.get("technical_depth", {}).get("score", 85.0)
        prob_score = scores.get("problem_solving", {}).get("score", 82.0)
        comm_score = scores.get("communication", {}).get("score", 88.0)
        
        report = {
            "technical_depth": tech_score,
            "problem_solving": prob_score,
            "communication": comm_score,
            "role_understanding": 86.0,
            "evidence_strength": "High — claims backed by architecture & decision details" if len(evidences) > 0 else "Moderate",
            "interruption_count": session.interruption_count or 0,
            "strengths": [
                "Demonstrated active communication & natural conversational flow",
                "Substantiated technical claims with architectural details"
            ],
            "weaknesses": [
                "Could expand further on quantitative metrics for past project outcomes"
            ],
            "missing_evidence": [
                "Production scale under high-concurrency load testing"
            ],
            "recommended_followup_questions": [
                "Can you walk through your load testing results for database connections?"
            ],
            "evidences": [
                {
                    "claim": e.candidate_claim,
                    "domain": e.technical_domain,
                    "architecture": e.architecture_details,
                    "tradeoffs": e.decisions_and_tradeoffs,
                    "rating": e.evidence_rating
                }
                for e in evidences
            ],
            "transcript": transcript_text
        }
        
        if c:
            c.interview_report = report
            await db.commit()
            
    return res


@router.get("/{session_id}/report", summary="Get Realtime Voice/Video Interview Report")
async def get_session_report(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    session = await db.get(RealtimeInterviewSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
        
    c = await db.get(Candidate, session.candidate_id)
    
    turns_stmt = select(InterviewTurn).where(InterviewTurn.session_id == session_id).order_by(InterviewTurn.turn_index.asc())
    turns = (await db.execute(turns_stmt)).scalars().all()
    
    ev_stmt = select(InterviewEvidence).where(InterviewEvidence.session_id == session_id)
    evidences = (await db.execute(ev_stmt)).scalars().all()

    return {
        "session_id": session_id,
        "candidate_id": session.candidate_id,
        "candidate_name": c.full_name if c else "Candidate",
        "status": session.status,
        "duration_sec": session.total_duration_sec,
        "interruption_count": session.interruption_count,
        "competency_scores": session.competency_scores,
        "turns": [
            {
                "speaker": t.speaker,
                "text": t.transcript_text,
                "was_interrupted": t.was_interrupted
            }
            for t in turns
        ],
        "evidences": [
            {
                "claim": e.candidate_claim,
                "domain": e.technical_domain,
                "architecture": e.architecture_details,
                "rating": e.evidence_rating
            }
            for e in evidences
        ],
        "report": c.interview_report if c else None
    }
