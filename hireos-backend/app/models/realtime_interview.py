"""Realtime Speech-to-Speech Video Interview Database Models."""
from sqlalchemy import Column, String, Integer, Float, Text, DateTime, Boolean, ForeignKey
from sqlalchemy.types import JSON
from sqlalchemy.sql import func
import uuid

from app.db.session import Base


class InterviewerProfile(Base):
    __tablename__ = "interviewer_profiles"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    name = Column(String(100), nullable=False)                         # e.g., "Sarah", "Alex", "Maya"
    role_title = Column(String(100), nullable=False)                   # e.g., "AI HR Manager", "Senior Software Engineer"
    interviewer_type = Column(String(30), default="MIXED", index=True) # HR, TECHNICAL, MIXED, CODING, SYSTEM_DESIGN
    difficulty = Column(String(20), default="MEDIUM")                  # EASY, MEDIUM, HARD
    persona_style = Column(String(50), default="CONVERSATIONAL")       # CONVERSATIONAL, DEEP_TECHNICAL, BEHAVIORAL
    avatar_url = Column(String(255), nullable=True)                    # URL or local avatar model reference
    avatar_provider = Column(String(50), default="AnimatedAvatarProvider") # AnimatedAvatarProvider, VideoAvatarProvider, RealtimeAvatarProvider
    voice_model = Column(String(50), default="en-US-Neural2-F")
    system_prompt = Column(Text, nullable=True)
    is_default = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class RealtimeInterviewSession(Base):
    __tablename__ = "realtime_interview_sessions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    candidate_id = Column(String(36), nullable=False, index=True)
    job_id = Column(String(36), nullable=True, index=True)
    room_name = Column(String(100), unique=True, nullable=False, index=True)
    status = Column(String(30), default="created", index=True)         # created, active, completed, cancelled
    interviewer_type = Column(String(30), default="MIXED")             # HR, TECHNICAL, MIXED, CODING, SYSTEM_DESIGN
    interviewer_persona = Column(String(100), default="Sarah - AI HR Manager")
    avatar_provider = Column(String(50), default="AnimatedAvatarProvider")
    current_stage = Column(String(40), default="INTRODUCTION")         # LOBBY, INTRODUCTION, WARMUP, TECHNICAL, BEHAVIORAL, CLOSING, COMPLETED
    
    started_at = Column(DateTime(timezone=True), nullable=True)
    ended_at = Column(DateTime(timezone=True), nullable=True)
    total_duration_sec = Column(Integer, default=0)
    interruption_count = Column(Integer, default=0)
    
    session_state_json = Column(JSON, default=dict)                    # Persisted InterviewState snapshot
    competency_scores = Column(JSON, default=dict)
    proctoring_config_json = Column(JSON, default=lambda: {
        "camera_required": True,
        "mic_required": True,
        "screen_share_required": False,
        "fullscreen_required": False
    })
    recruiter_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)


class InterviewStateModel(Base):
    __tablename__ = "interview_states"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    session_id = Column(String(36), nullable=False, index=True)
    candidate_id = Column(String(36), nullable=False, index=True)
    job_id = Column(String(36), nullable=True)
    
    current_topic = Column(String(100), default="Introduction")
    current_question = Column(Text, nullable=True)
    depth_level = Column(Integer, default=1)                           # 1 to 6 depth ladder
    confidence_score = Column(Float, default=75.0)
    
    covered_skills = Column(JSON, default=list)
    missing_skills = Column(JSON, default=list)
    candidate_claims = Column(JSON, default=list)
    unanswered_topics = Column(JSON, default=list)
    evidence_collected = Column(JSON, default=list)
    
    is_complete = Column(Boolean, default=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class InterviewParticipant(Base):
    __tablename__ = "interview_participants"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    session_id = Column(String(36), nullable=False, index=True)
    identity = Column(String(100), nullable=False)
    display_name = Column(String(100), nullable=False)
    role = Column(String(30), nullable=False)                          # candidate, ai_interviewer, recruiter_observer
    joined_at = Column(DateTime(timezone=True), server_default=func.now())
    left_at = Column(DateTime(timezone=True), nullable=True)


class InterviewTurn(Base):
    __tablename__ = "interview_turns"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    session_id = Column(String(36), nullable=False, index=True)
    turn_index = Column(Integer, nullable=False)
    speaker = Column(String(20), nullable=False)                       # ai, candidate
    transcript_text = Column(Text, nullable=False)
    was_interrupted = Column(Boolean, default=False)
    audio_duration_sec = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class InterviewEvent(Base):
    __tablename__ = "interview_events"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    session_id = Column(String(36), nullable=False, index=True)
    event_type = Column(String(50), nullable=False, index=True)        # candidate_interrupted, tool_executed, persona_switched, etc.
    detail = Column(Text, nullable=True)
    payload = Column(JSON, default=dict)
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)


class InterviewEvidence(Base):
    __tablename__ = "interview_evidences"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    session_id = Column(String(36), nullable=False, index=True)
    candidate_claim = Column(Text, nullable=False)
    technical_domain = Column(String(50), nullable=True)
    architecture_details = Column(Text, nullable=True)
    decisions_and_tradeoffs = Column(Text, nullable=True)
    problems_and_debugging = Column(Text, nullable=True)
    measurable_outcomes = Column(Text, nullable=True)
    evidence_rating = Column(String(20), default="strong")              # strong, partial, weak, unsubstantiated
    created_at = Column(DateTime(timezone=True), server_default=func.now())
