"""Additive, evidence-first contracts. Unknown scores are null, never zero."""
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

Score = Annotated[float, Field(ge=0, le=100, allow_inf_nan=False)]
DimensionName = Literal[
    "Technical Depth", "Problem Solving", "Communication", "Leadership",
    "Adaptability", "Project Depth", "Domain Knowledge", "Learning Velocity",
]


class Evidence(BaseModel):
    id: str
    source: str
    text: str
    kind: Literal["profile", "resume", "job", "assessment", "interview", "notes", "ai_report"]


class Insight(BaseModel):
    text: str
    evidence_ids: list[str] = Field(min_length=1)


class IntelligenceSection(BaseModel):
    title: str
    insights: list[Insight] = Field(default_factory=list)
    unavailable_reason: str | None = None


class Dimension(BaseModel):
    name: DimensionName
    score: Score | None = None
    evidence_ids: list[str] = Field(default_factory=list)
    basis: str = "Unavailable: no dimension-specific evaluation is stored."


class SkillGap(BaseModel):
    skill: str
    status: Literal["matched", "partial", "missing"]
    evidence_ids: list[str]
    requirement_ids: list[str]
    reason: str


class ScoreExplanation(BaseModel):
    key: str
    label: str
    score: Score | None = None
    evidence_ids: list[str] = Field(default_factory=list)
    positive_factors: list[Insight] = Field(default_factory=list)
    negative_factors: list[Insight] = Field(default_factory=list)
    supporting_evidence_ids: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    confidence: Literal["low", "medium"] = "low"
    confidence_reason: str
    limitation: str


class TimelineEvent(BaseModel):
    title: str
    occurred_at: datetime | None = None
    evidence_ids: list[str] = Field(min_length=1)
    detail: str


class CandidateTwin(BaseModel):
    candidate_id: str
    candidate_name: str
    job_title: str | None
    generated_at: datetime
    mode: Literal["evidence_only", "ai_enriched"] = "evidence_only"
    evidence: list[Evidence]
    sections: list[IntelligenceSection]
    career_dna: list[Dimension]
    scores: list[ScoreExplanation]
    skill_gaps: list[SkillGap]
    development_path: list[Insight]
    technical_readiness: Score | None = None
    readiness_method: str
    timeline: list[TimelineEvent]
    limitations: list[str]


class SimulationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    skills: list[Annotated[str, Field(min_length=1, max_length=120)]] = Field(min_length=1, max_length=10)


class SimulationResult(BaseModel):
    label: Literal["AI Simulation"] = "AI Simulation"
    current_readiness: Score
    simulated_readiness: Score
    change: float
    skills: list[str]
    reasons: list[Insight]
    evidence: list[Evidence]
    method: str
    disclaimer: str = "Hypothetical skill coverage only, not a factual prediction or guaranteed outcome. Existing candidate scores and records are unchanged."


class AIQuote(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    evidence_id: str
    quote: str = Field(min_length=8, max_length=1000)


class AIDimension(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: DimensionName
    score: Score
    quotes: list[AIQuote] = Field(min_length=1, max_length=3)


class AIFactor(BaseModel):
    model_config = ConfigDict(extra="forbid")
    score_key: Literal["resume", "assessment", "interview"]
    polarity: Literal["positive", "negative"]
    quote: AIQuote


class TwinEnrichment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    dimensions: list[AIDimension] = Field(default_factory=list, max_length=8)
    factors: list[AIFactor] = Field(default_factory=list, max_length=12)
