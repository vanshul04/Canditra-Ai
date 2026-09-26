"""Candidate Assessment V2 Database Models."""
from sqlalchemy import Column, String, Integer, Float, Text, DateTime, Boolean, ForeignKey
from sqlalchemy.types import JSON
from sqlalchemy.sql import func
import uuid

from app.db.session import Base


class QuestionBank(Base):
    __tablename__ = "question_bank"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    question_type = Column(String(30), nullable=False, index=True)  # mcq, coding, sql, debugging, subjective
    difficulty = Column(String(20), default="medium", index=True)   # easy, medium, hard
    skills = Column(JSON, default=list)                             # ["Python", "FastAPI", "SQL"]
    tags = Column(JSON, default=list)
    points = Column(Integer, default=10)
    time_limit_seconds = Column(Integer, default=300)
    status = Column(String(20), default="DRAFT", index=True)        # DRAFT, REVIEW, APPROVED, PUBLISHED, ARCHIVED
    
    # MCQ fields
    options = Column(JSON, default=list)                            # ["A. ...", "B. ..."]
    correct_answer = Column(String(50), nullable=True)             # "A" or ["A", "C"]
    
    # Coding / Debugging fields
    starter_code = Column(JSON, default=dict)                       # {"python": "...", "javascript": "..."}
    test_cases = Column(JSON, default=list)                         # [{"id": 1, "input": "...", "expected_output": "...", "is_hidden": False}]
    code_constraints = Column(Text, nullable=True)
    
    # SQL fields
    sql_schema = Column(Text, nullable=True)                        # DDL statements for test sandbox
    sql_seed_data = Column(Text, nullable=True)                     # INSERT statements for test sandbox
    sql_expected_output = Column(JSON, nullable=True)               # Sample or expected table data
    
    # Subjective / Explanation fields
    rubric = Column(Text, nullable=True)
    solution_explanation = Column(Text, nullable=True)
    
    created_by = Column(String(100), default="admin")
    version = Column(Integer, default=1)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class AssessmentV2(Base):
    __tablename__ = "assessments_v2"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    job_id = Column(String(36), nullable=True, index=True)
    role_target = Column(String(100), nullable=True)
    difficulty = Column(String(20), default="medium")
    duration_minutes = Column(Integer, default=60)
    passing_score = Column(Float, default=70.0)
    max_attempts = Column(Integer, default=1)
    randomization_config = Column(JSON, default=dict)             # {"randomize_questions": True, "randomize_options": True}
    navigation_policy = Column(String(30), default="free")        # free, sequential
    proctoring_config = Column(JSON, default=lambda: {
        "camera_required": True,
        "mic_required": False,
        "screen_share_required": False,
        "fullscreen_required": True,
        "tab_monitoring": True,
        "copy_paste_policy": "warn"                                # allowed, warn, blocked
    })
    status = Column(String(20), default="draft", index=True)       # draft, published, archived
    version = Column(Integer, default=1)
    created_by = Column(String(100), default="admin")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)


class AssessmentSection(Base):
    __tablename__ = "assessment_sections"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    assessment_id = Column(String(36), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    section_type = Column(String(30), nullable=False)             # mcq, coding, sql, debugging, subjective
    order_index = Column(Integer, default=0)
    time_limit_minutes = Column(Integer, default=15)
    points = Column(Integer, default=20)
    question_ids = Column(JSON, default=list)                      # list of QuestionBank IDs
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AssessmentTemplate(Base):
    __tablename__ = "assessment_templates"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    title = Column(String(255), nullable=False)
    role_target = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    sections_blueprint = Column(JSON, default=list)                # list of section configurations
    proctoring_config = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AssessmentAttemptV2(Base):
    __tablename__ = "assessment_attempts_v2"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    assessment_id = Column(String(36), nullable=False, index=True)
    candidate_id = Column(String(36), nullable=False, index=True)
    status = Column(String(30), default="in_progress", index=True) # in_progress, submitted, expired, cancelled
    
    started_at = Column(DateTime(timezone=True), server_default=func.now())
    section_started_at = Column(DateTime(timezone=True), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    submitted_at = Column(DateTime(timezone=True), nullable=True)
    
    current_section_index = Column(Integer, default=0)
    current_question_id = Column(String(36), nullable=True)
    
    total_score = Column(Float, nullable=True)
    section_scores = Column(JSON, default=dict)
    skill_scores = Column(JSON, default=dict)
    proctoring_summary = Column(JSON, default=dict)                # {"total_events": 0, "warnings": 0, "high_severity": 0}
    ai_analysis_report = Column(JSON, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AssessmentAnswerV2(Base):
    __tablename__ = "assessment_answers_v2"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    attempt_id = Column(String(36), nullable=False, index=True)
    question_id = Column(String(36), nullable=False, index=True)
    section_id = Column(String(36), nullable=True)
    
    answer_data = Column(JSON, default=dict)                       # {"selected_option": "A", "code": "...", "sql": "...", "text": "..."}
    is_flagged = Column(Boolean, default=False)
    is_autosaved = Column(Boolean, default=True)
    execution_result = Column(JSON, nullable=True)
    
    score = Column(Float, default=0.0)
    max_points = Column(Float, default=10.0)
    graded = Column(Boolean, default=False)
    feedback = Column(Text, nullable=True)
    
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ProctoringEventV2(Base):
    __tablename__ = "proctoring_events_v2"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    attempt_id = Column(String(36), nullable=False, index=True)
    candidate_id = Column(String(36), nullable=False, index=True)
    assessment_id = Column(String(36), nullable=True)
    
    event_type = Column(String(50), nullable=False, index=True)    # camera_started, fullscreen_exited, tab_hidden, copy_event, etc.
    severity = Column(String(20), default="INFO", index=True)      # INFO, WARNING, HIGH
    metadata_json = Column(JSON, default=dict)
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)
