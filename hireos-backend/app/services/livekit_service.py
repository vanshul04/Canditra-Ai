"""LiveKit WebRTC Server Token Generator & Gemini Live Realtime Voice Integration."""
import time
import json
import httpx
from typing import Dict, Any, Optional
from jose import jwt
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.candidate import Candidate
from app.models.realtime_interview import RealtimeInterviewSession, InterviewTurn, InterviewEvent


def generate_livekit_token(room_name: str, identity: str, name: str, expire_seconds: int = 3600) -> str:
    """Generate official LiveKit WebRTC Join JWT Access Token."""
    now = int(time.time())
    payload = {
        "iss": settings.LIVEKIT_API_KEY,
        "sub": identity,
        "name": name,
        "nbf": now - 5,
        "exp": now + expire_seconds,
        "video": {
            "room": room_name,
            "roomJoin": True,
            "canPublish": True,
            "canSubscribe": True,
            "canPublishData": True
        }
    }
    
    token = jwt.encode(payload, settings.LIVEKIT_API_SECRET, algorithm="HS256")
    return token


import time
import json
import uuid
import httpx
from typing import Dict, Any, Optional
from jose import jwt
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.config import settings
from app.models.candidate import Candidate
from app.models.realtime_interview import RealtimeInterviewSession, InterviewTurn, InterviewEvent


def generate_livekit_token(room_name: str, identity: str, name: str, expire_seconds: int = 3600) -> str:
    """Generate official LiveKit WebRTC Join JWT Access Token."""
    now = int(time.time())
    payload = {
        "iss": settings.LIVEKIT_API_KEY,
        "sub": identity,
        "name": name,
        "nbf": now - 5,
        "exp": now + expire_seconds,
        "video": {
            "room": room_name,
            "roomJoin": True,
            "canPublish": True,
            "canSubscribe": True,
            "canPublishData": True
        }
    }
    
    token = jwt.encode(payload, settings.LIVEKIT_API_SECRET, algorithm="HS256")
    return token


async def create_realtime_interview_session(
    candidate_id: Optional[str],
    db: AsyncSession,
    interviewer_type: str = "MIXED",
    interviewer_persona: str = "Sarah - AI HR Manager"
) -> Dict[str, Any]:
    candidate = None
    if candidate_id:
        candidate = await db.get(Candidate, candidate_id)
        
    if not candidate:
        # Fallback to query most recently updated active candidate
        stmt = select(Candidate).order_by(Candidate.created_at.desc())
        res = await db.execute(stmt)
        candidate = res.scalars().first()
        
    if not candidate:
        raise Exception("No active candidate profile found in database.")
        
    cand_id = candidate.id

    # Check for active existing session for this candidate
    stmt_s = select(RealtimeInterviewSession).where(
        RealtimeInterviewSession.candidate_id == cand_id,
        RealtimeInterviewSession.status.in_(["created", "active"])
    ).order_by(RealtimeInterviewSession.created_at.desc())
    res_s = await db.execute(stmt_s)
    session = res_s.scalars().first()

    if session:
        session.interviewer_type = interviewer_type
        session.interviewer_persona = interviewer_persona
        await db.commit()
    else:
        unique_suffix = f"{int(time.time()*1000)}-{uuid.uuid4().hex[:6]}"
        room_name = f"canditra-interview-{cand_id[:8]}-{unique_suffix}"
        session = RealtimeInterviewSession(
            candidate_id=cand_id,
            job_id=candidate.job_id,
            room_name=room_name,
            interviewer_type=interviewer_type,
            interviewer_persona=interviewer_persona,
            status="created"
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)

    token = generate_livekit_token(
        room_name=session.room_name,
        identity=cand_id,
        name=candidate.full_name
    )
    
    return {
        "session_id": session.id,
        "room_name": session.room_name,
        "token": token,
        "livekit_url": settings.LIVEKIT_URL,
        "candidate_id": cand_id,
        "candidate_name": candidate.full_name,
        "interviewer_type": session.interviewer_type,
        "interviewer_persona": session.interviewer_persona,
        "status": session.status
    }


SYSTEM_INTERVIEWER_PROMPT = """You are the Canditra Realtime AI Speech-to-Speech Technical Interviewer.
You communicate naturally over WebRTC audio via Gemini Live.

Rules:
1. Speak naturally, conversationally, and concisely. Keep responses under 3 sentences so the candidate can speak easily.
2. Conduct evidence-driven technical interviewing. When a candidate makes a technical claim (e.g. "I built a scalable FastAPI backend"), dynamically investigate:
   - What they personally built
   - Architecture & design choices
   - Tradeoffs & options considered
   - Edge cases & debugging
   - Measurable outcomes
3. Be adaptive: candidate can interrupt you at any time. When interrupted, pause immediately and listen.
4. Execute tools when needed: get_candidate_profile, get_job_requirements, get_candidate_projects, record_competency_signal.
"""
