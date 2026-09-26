"""Agent Execution Trace Model."""
from sqlalchemy import Column, String, Integer, Float, Text, DateTime, ForeignKey
from sqlalchemy.types import JSON
from sqlalchemy.sql import func
import uuid

from app.db.session import Base


class AgentExecutionTrace(Base):
    __tablename__ = "agent_execution_traces"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    candidate_id = Column(String(36), ForeignKey("candidates.id"), nullable=False, index=True)
    agent_name = Column(String(50), nullable=False)
    status = Column(String(20), default="completed")  # completed, processing, failed, pending
    input_summary = Column(Text, nullable=True)
    output_summary = Column(Text, nullable=True)
    score = Column(Float, nullable=True)
    confidence = Column(String(20), nullable=True)
    evidence = Column(JSON, default=list)
    duration_ms = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
