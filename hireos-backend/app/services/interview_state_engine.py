"""Agentic Realtime Interview State Machine, Depth Ladder & Personas."""
from dataclasses import dataclass, field
from typing import Dict, Any, List, Optional
from datetime import datetime, timezone
import json
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.realtime_interview import (
    RealtimeInterviewSession, InterviewStateModel, InterviewerProfile, InterviewEvent
)
from app.models.candidate import Candidate
from app.models.job import Job


@dataclass
class InterviewState:
    interview_id: str
    candidate_id: str
    job_id: Optional[str]
    interviewer_type: str = "MIXED"  # HR, TECHNICAL, MIXED, CODING, SYSTEM_DESIGN
    persona_name: str = "Sarah - AI HR Manager"
    stage: str = "INTRODUCTION"     # LOBBY, INTRODUCTION, WARMUP, TECHNICAL, BEHAVIORAL, CLOSING, COMPLETED
    current_topic: str = "Introduction"
    current_question: str = ""
    depth_level: int = 1            # 1: Definition -> 2: Implementation -> 3: Tradeoffs -> 4: Failures -> 5: Scaling -> 6: Architecture
    confidence_score: float = 75.0
    follow_up_count: int = 0
    candidate_claims: List[str] = field(default_factory=list)
    covered_skills: List[str] = field(default_factory=list)
    missing_skills: List[str] = field(default_factory=list)
    unanswered_topics: List[str] = field(default_factory=list)
    evidence_collected: List[Dict[str, Any]] = field(default_factory=list)
    remaining_time_sec: int = 1800


PERSONA_CONFIGS = {
    "HR": {
        "name": "Sarah",
        "role_title": "AI HR Manager",
        "style": "CONVERSATIONAL",
        "system_prompt": "You are Sarah, a warm, professional, highly conversational AI HR Manager. Evaluate motivation, leadership, teamwork, adaptability, and culture fit."
    },
    "TECHNICAL": {
        "name": "Alex",
        "role_title": "Senior Software Engineer",
        "style": "DEEP_TECHNICAL",
        "system_prompt": "You are Alex, a senior software engineer. Evaluate system architecture, coding depth, database choices, tradeoffs, and debugging."
    },
    "MIXED": {
        "name": "Maya",
        "role_title": "Lead Engineering Manager",
        "style": "BALANCED",
        "system_prompt": "You are Maya, a Lead Engineering Manager conducting a comprehensive HR and technical evaluation."
    }
}


class InterviewStateEngine:

    @staticmethod
    async def load_or_create_state(session_id: str, db: AsyncSession) -> InterviewState:
        session = await db.get(RealtimeInterviewSession, session_id)
        if not session:
            raise Exception(f"Session {session_id} not found")

        stmt = select(InterviewStateModel).where(InterviewStateModel.session_id == session_id)
        res = await db.execute(stmt)
        state_model = res.scalars().first()

        if not state_model:
            c = await db.get(Candidate, session.candidate_id)
            j = await db.get(Job, session.job_id) if session.job_id else None

            missing = list(j.required_skills) if j and j.required_skills else ["Python", "FastAPI", "SQL", "Docker"]

            state_model = InterviewStateModel(
                session_id=session_id,
                candidate_id=session.candidate_id,
                job_id=session.job_id,
                current_topic="Introduction",
                depth_level=1,
                confidence_score=75.0,
                covered_skills=[],
                missing_skills=missing,
                candidate_claims=[],
                unanswered_topics=["Project Experience", "Technical Architecture", "System Tradeoffs"],
                evidence_collected=[]
            )
            db.add(state_model)
            await db.commit()

        return InterviewState(
            interview_id=session_id,
            candidate_id=session.candidate_id,
            job_id=session.job_id,
            interviewer_type=session.interviewer_type or "MIXED",
            persona_name=session.interviewer_persona or "Sarah - AI HR Manager",
            stage=session.current_stage or "INTRODUCTION",
            current_topic=state_model.current_topic or "Introduction",
            current_question=state_model.current_question or "",
            depth_level=state_model.depth_level or 1,
            confidence_score=state_model.confidence_score or 75.0,
            candidate_claims=state_model.candidate_claims or [],
            covered_skills=state_model.covered_skills or [],
            missing_skills=state_model.missing_skills or [],
            unanswered_topics=state_model.unanswered_topics or [],
            evidence_collected=state_model.evidence_collected or []
        )

    @staticmethod
    async def update_state(session_id: str, updates: Dict[str, Any], db: AsyncSession):
        stmt = select(InterviewStateModel).where(InterviewStateModel.session_id == session_id)
        res = await db.execute(stmt)
        state_model = res.scalars().first()
        session = await db.get(RealtimeInterviewSession, session_id)

        if state_model:
            for k, v in updates.items():
                if hasattr(state_model, k):
                    setattr(state_model, k, v)
        if session and "stage" in updates:
            session.current_stage = updates["stage"]

        await db.commit()

    @staticmethod
    def determine_next_conversational_strategy(
        state: InterviewState,
        candidate_response: str
    ) -> Dict[str, Any]:
        """Agentic decision engine for next question, follow-up, or stage transition."""
        resp_lower = candidate_response.lower()

        # Check for claim keywords
        claims_detected = []
        for term in ["built", "developed", "created", "designed", "architected", "scaled", "optimized", "fastapi", "python", "docker", "postgres", "redis", "yolo", "rag", "llm"]:
            if term in resp_lower:
                claims_detected.append(term)

        # Decision heuristic: probe claim vs advance depth ladder vs switch persona
        if claims_detected and state.depth_level < 5:
            new_depth = min(6, state.depth_level + 1)
            strategy = "PROBE_TECHNICAL_CLAIM"
            action = f"Probe personal implementation, architecture, and tradeoffs for claimed tech: {', '.join(claims_detected[:2])}"
        elif len(candidate_response.split()) < 8:
            strategy = "REQUEST_ELABORATION"
            new_depth = state.depth_level
            action = "Candidate response was brief. Request concrete practical examples."
        elif state.depth_level >= 4 and state.stage == "TECHNICAL":
            strategy = "SYSTEM_DESIGN_SCENARIO"
            new_depth = 5
            action = "Advance to failure cases and high-throughput scaling scenario."
        else:
            strategy = "ADVANCE_TOPIC"
            new_depth = 1
            action = "Transition naturally to the next core skill topic."

        return {
            "strategy": strategy,
            "next_depth_level": new_depth,
            "detected_claims": claims_detected,
            "action_directive": action
        }
