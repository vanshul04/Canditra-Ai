"""DeepInterview-Style Preparation Engine — Prep/Live/Post Pipeline & Context Grounding."""
import json
import httpx
from typing import Dict, Any, List, Optional
from dataclasses import dataclass, field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.config import settings
from app.models.candidate import Candidate
from app.models.job import Job
from app.models.assessment import AssessmentSubmission
from app.models.assessment_v2 import AssessmentAttemptV2


@dataclass
class CandidateInterviewContext:
    candidate_id: str
    candidate_name: str
    email: str
    current_role: str
    years_of_experience: float
    skills: List[str]
    resume_text: str
    projects: List[Dict[str, Any]]
    github_url: Optional[str]
    job_id: Optional[str]
    job_title: str
    job_description: str
    required_skills: List[str]
    assessment_score: Optional[float]
    assessment_breakdown: Optional[Dict[str, Any]]


@dataclass
class InterviewPlan:
    introduction_greeting: str
    project_topics: List[Dict[str, Any]]
    technical_topics: List[Dict[str, Any]]
    behavioral_topics: List[Dict[str, Any]]
    competency_rubrics: Dict[str, Any]
    difficulty_curve: str
    time_budget_minutes: int = 30


async def build_candidate_interview_context(candidate_id: str, db: AsyncSession) -> CandidateInterviewContext:
    candidate = await db.get(Candidate, candidate_id)
    if not candidate:
        raise Exception(f"Candidate {candidate_id} not found")

    job = await db.get(Job, candidate.job_id) if candidate.job_id else None

    # Fetch projects
    projects = []
    if candidate.github_data and isinstance(candidate.github_data, dict) and candidate.github_data.get("available"):
        for repo in candidate.github_data.get("repository_descriptions", []):
            projects.append({
                "name": repo.get("name"),
                "description": repo.get("description"),
                "language": repo.get("language")
            })

    if not projects and candidate.resume_text:
        # Extract project lines from resume
        for line in candidate.resume_text.split("\n"):
            line_str = line.strip()
            if any(term in line_str.lower() for term in ["built", "developed", "project", "created", "designed", "architected"]):
                if len(line_str) > 15:
                    projects.append({"name": "Resume Project Highlight", "description": line_str})

    # Fetch assessment V2 attempt
    stmt_att = select(AssessmentAttemptV2).where(
        AssessmentAttemptV2.candidate_id == candidate_id,
        AssessmentAttemptV2.status == "submitted"
    ).order_by(AssessmentAttemptV2.submitted_at.desc())
    res_att = await db.execute(stmt_att)
    att = res_att.scalars().first()

    ass_score = candidate.ai_assessment_score or (att.total_score if att else None)
    ass_breakdown = att.skill_scores if att else None

    return CandidateInterviewContext(
        candidate_id=candidate.id,
        candidate_name=candidate.full_name,
        email=candidate.email,
        current_role=candidate.current_role or "Software Engineer",
        years_of_experience=candidate.years_of_experience or 3.0,
        skills=candidate.skills or [],
        resume_text=candidate.resume_text or "",
        projects=projects[:5],
        github_url=candidate.github_url,
        job_id=candidate.job_id,
        job_title=job.title if job else "Software Engineer",
        job_description=job.description or (job.requirements if job else "Fullstack/Backend Position"),
        required_skills=job.required_skills if job else ["Python", "FastAPI", "SQL", "Docker"],
        assessment_score=ass_score,
        assessment_breakdown=ass_breakdown
    )


async def generate_interview_plan(context: CandidateInterviewContext) -> InterviewPlan:
    """PREP PHASE: DeepInterview-style precomputed question plan & project probing points."""
    top_project = context.projects[0]["description"] if context.projects else "recent technical work"
    
    prompt = f"""You are a Lead AI Interview Planner. Generate a DeepInterview-style precomputed interview plan.

CANDIDATE: {context.candidate_name} ({context.current_role}, {context.years_of_experience} yrs exp)
SKILLS: {', '.join(context.skills)}
PROJECT HIGHLIGHT: {top_project}
JOB TITLE: {context.job_title}
JOB DESCRIPTION: {context.job_description}
ASSESSMENT SCORE: {context.assessment_score or 'Not taken'}

Return ONLY a valid JSON object (no markdown, no preamble):
{{
  "introduction_greeting": "Hi {context.candidate_name.split()[0]}! I noticed you worked on {top_project[:60]}. Let's start there: what was the most challenging technical decision you faced?",
  "project_topics": [
    {{
      "project_name": "{context.projects[0]['name'] if context.projects else 'Core Project'}",
      "initial_probe": "Walk me through the architecture of this project and your specific contribution.",
      "probing_depths": [
        "Why did you choose this architecture over alternative designs?",
        "What trade-offs did your design introduce?",
        "How would you scale this system to handle 10x traffic?"
      ]
    }}
  ],
  "technical_topics": [
    {{"skill": "{context.required_skills[0] if context.required_skills else 'Python'}", "focus": "System fundamentals, memory management, and concurrency"}},
    {{"skill": "{context.required_skills[1] if len(context.required_skills) > 1 else 'SQL'}", "focus": "Database indexing, query optimization, and transaction isolation"}}
  ],
  "behavioral_topics": [
    {{"competency": "Conflict & Ownership", "question": "Describe a time when you disagreed with an architectural decision on your team."}}
  ],
  "difficulty_curve": "MEDIUM_TO_HARD",
  "time_budget_minutes": 30
}}
"""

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
                    "messages": [{"role": "user", "content": prompt}]
                }
            )
            resp.raise_for_status()
            raw = resp.json()["choices"][0]["message"]["content"].strip()
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            data = json.loads(raw.strip())
            return InterviewPlan(
                introduction_greeting=data.get("introduction_greeting", f"Hi {context.candidate_name.split()[0]}, welcome to your interview!"),
                project_topics=data.get("project_topics", []),
                technical_topics=data.get("technical_topics", []),
                behavioral_topics=data.get("behavioral_topics", []),
                competency_rubrics={
                    "Technical Depth": "Evaluates architectural understanding and deep domain knowledge",
                    "Problem Solving": "Evaluates trade-off analysis and debugging approach",
                    "Communication": "Evaluates clarity, structure, and active listening"
                },
                difficulty_curve=data.get("difficulty_curve", "MEDIUM")
            )
        except Exception:
            return InterviewPlan(
                introduction_greeting=f"Hi {context.candidate_name.split()[0]}! Welcome to your Canditra interview for the {context.job_title} position. Let's start by discussing your background and key projects.",
                project_topics=[{
                    "project_name": "Primary Engineering Project",
                    "initial_probe": "Could you walk me through the architecture of your most recent project?",
                    "probing_depths": ["Why did you choose this architecture?", "What trade-offs did you make?"]
                }],
                technical_topics=[{"skill": "Software Engineering", "focus": "Core principles & scalability"}],
                behavioral_topics=[{"competency": "Technical Communication", "question": "Walk me through how you explain complex technical ideas to teammates."}],
                competency_rubrics={"Technical Depth": "Domain knowledge", "Communication": "Clarity"},
                difficulty_curve="MEDIUM"
            )
