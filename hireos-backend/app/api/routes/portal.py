"""
Candidate Portal routes:
  POST /portal/login                         — candidate auth
  GET  /portal/me                            — candidate info
  POST /portal/assessment/generate           — AI generates test questions
  POST /portal/assessment/submit             — grade + save answers
  POST /portal/assessment/cheat-flag         — record proctoring violation
  POST /portal/interview/questions           — AI generates interview questions
  POST /portal/interview/score               — grade interview transcript

  POST /candidates/{id}/move-to-test         — admin: set portal_status=test + email
  POST /candidates/{id}/move-to-interview    — admin: set portal_status=interview + email
"""
import json
import random
import string
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional, List

from app.core.config import settings
from app.core.dependencies import get_db, get_current_user, require_admin
from app.core.security import hash_password, verify_password, create_access_token
from app.models.candidate import Candidate, PortalStatus, CandidateStage
from app.models.job import Job
from app.services.email import send_portal_credentials

logger = logging.getLogger("hireos.portal")

router = APIRouter()

# PORTAL_URL is now retrieved from settings.PORTAL_URL

# ──────────────────────────────────────────────────────────────────────────────
# Schemas
# ──────────────────────────────────────────────────────────────────────────────

class PortalLogin(BaseModel):
    email: str
    password: str

class CheatFlagEvent(BaseModel):
    event_type: str          # "tab_switch" | "fullscreen_exit" | "copy_paste"
    timestamp: Optional[str] = None

class AssessmentSubmit(BaseModel):
    answers: dict            # {question_id: answer_text_or_choice}
    duration_seconds: Optional[int] = None
    auto_submitted: Optional[bool] = False

class InterviewScoreRequest(BaseModel):
    transcript: str          # full Q&A transcript text
    question_count: int

class BulkActionRequest(BaseModel):
    candidate_ids: List[str]

# ──────────────────────────────────────────────────────────────────────────────
# Helpers
# ──────────────────────────────────────────────────────────────────────────────

def generate_password(length: int = 8) -> str:
    alphabet = string.ascii_letters + string.digits
    # Ensure at least one digit and one letter
    pwd = (
        random.choice(string.ascii_uppercase) +
        random.choice(string.ascii_lowercase) +
        random.choice(string.digits) +
        "".join(random.choices(alphabet, k=length - 3))
    )
    return "".join(random.sample(pwd, len(pwd)))  # shuffle


async def _get_candidate_from_jwt(
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Candidate:
    if current_user.get("role") != "candidate":
        raise HTTPException(status_code=403, detail="Candidate access only")
    candidate_id = current_user.get("candidate_id")
    c = await db.get(Candidate, candidate_id)
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return c


async def _call_groq(prompt: str) -> str:
    """Call Groq LLM with automatic model fallback."""
    import httpx
    candidate_models = [settings.GROQ_MODEL, "groq/compound", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"]
    # De-duplicate while preserving order
    models = list(dict.fromkeys([m for m in candidate_models if m]))

    headers = {
        "Authorization": f"Bearer {settings.GROQ_API_KEY}",
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=60) as client:
        last_exception = None
        for model in models:
            payload = {
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "max_tokens": settings.GROQ_MAX_TOKENS,
                "temperature": 0.7,
            }
            try:
                resp = await client.post(
                    f"{settings.GROQ_BASE_URL}/chat/completions",
                    json=payload,
                    headers=headers,
                )
                if resp.status_code == 200:
                    return resp.json()["choices"][0]["message"]["content"]
                logger.warning(f"Groq model {model} returned status {resp.status_code}: {resp.text}")
            except Exception as e:
                logger.warning(f"Groq model {model} error: {e}")
                last_exception = e

        raise last_exception or Exception("All Groq models failed")


# ──────────────────────────────────────────────────────────────────────────────
# Candidate Auth
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/login")
async def portal_login(data: PortalLogin, db: AsyncSession = Depends(get_db)):
    """Candidate login using email + portal password."""
    result = await db.execute(select(Candidate).where(Candidate.email == data.email))
    c = result.scalar_one_or_none()
    if not c or not c.portal_password_hash:
        raise HTTPException(status_code=401, detail="Invalid credentials or portal not activated")
    if not verify_password(data.password, c.portal_password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if c.stage == CandidateStage.rejected:
        raise HTTPException(status_code=403, detail="Your application has been closed and portal access is no longer available.")
    if c.portal_status == PortalStatus.none:
        raise HTTPException(status_code=403, detail="Your portal access has not been activated yet")

    payload = {
        "sub": c.id,
        "role": "candidate",
        "candidate_id": c.id,
        "portal_status": c.portal_status.value,
    }
    token = create_access_token(payload)
    return {
        "access_token": token,
        "token_type": "bearer",
        "candidate_id": c.id,
        "portal_status": c.portal_status.value,
        "full_name": c.full_name,
    }


@router.get("/me")
async def portal_me(
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return candidate profile + portal status for the logged-in candidate."""
    if current_user.get("role") != "candidate":
        raise HTTPException(status_code=403, detail="Candidate access only")
    c = await db.get(Candidate, current_user.get("candidate_id"))
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")

    job_title = None
    if c.job_id:
        job = await db.get(Job, c.job_id)
        job_title = job.title if job else None

    return {
        "id": c.id,
        "full_name": c.full_name,
        "email": c.email,
        "job_id": c.job_id,
        "job_title": job_title,
        "portal_status": c.portal_status.value if c.portal_status else "none",
        "stage": c.stage.value if c.stage else "applied",
        "attempt_count": c.attempt_count or 0,
        "cheat_flags": c.cheat_flags or [],
        "ai_assessment_score": c.ai_assessment_score,
        "interview_score": c.interview_score,
    }


# ──────────────────────────────────────────────────────────────────────────────
# Admin: Move to Stage
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/candidates/{candidate_id}/move-to-test")
async def move_to_test(
    candidate_id: str,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    admin: dict = Depends(get_current_user),
):
    """Admin: activate test stage for a candidate, generate password, send email."""
    c = await db.get(Candidate, candidate_id)
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")

    raw_password = generate_password()
    c.portal_password_hash = hash_password(raw_password)
    c.portal_status = PortalStatus.test
    c.stage = CandidateStage.assessment
    c.last_email_sent = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(c)

    background_tasks.add_task(
        send_portal_credentials,
        to_email=c.email,
        candidate_name=c.full_name,
        stage="test",
        login_url=settings.PORTAL_URL,
        username=c.email,
        password=raw_password,
    )

    return {
        "success": True,
        "portal_status": "test",
        "portal_password": raw_password,
        "email_sent": True, # Indicated as True because it's queued
        "login_url": settings.PORTAL_URL,
        "message": f"Candidate moved to Assessment Stage. Email invite queued for {c.email}.",
    }


@router.post("/candidates/{candidate_id}/move-to-interview")
async def move_to_interview(
    candidate_id: str,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    admin: dict = Depends(get_current_user),
):
    """Admin: activate interview stage for a candidate."""
    c = await db.get(Candidate, candidate_id)
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")

    raw_password = generate_password()
    c.portal_password_hash = hash_password(raw_password)
    c.portal_status = PortalStatus.interview
    c.stage = CandidateStage.interview
    c.last_email_sent = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(c)

    background_tasks.add_task(
        send_portal_credentials,
        to_email=c.email,
        candidate_name=c.full_name,
        stage="interview",
        login_url=settings.PORTAL_URL,
        username=c.email,
        password=raw_password,
    )

    return {
        "success": True,
        "portal_status": "interview",
        "portal_password": raw_password,
        "email_sent": True,
        "login_url": settings.PORTAL_URL,
        "message": f"Candidate moved to Interview Stage. Email invite queued for {c.email}.",
    }


# ──────────────────────────────────────────────────────────────────────────────
# Admin: Bulk Actions
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/candidates/bulk/move-to-test")
async def bulk_move_to_test(
    data: BulkActionRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    admin: dict = Depends(get_current_user),
):
    """Bulk move candidates to test stage and send emails."""
    results = []
    for cid in data.candidate_ids:
        c = await db.get(Candidate, cid)
        if not c:
            continue
            
        raw_password = generate_password()
        c.portal_password_hash = hash_password(raw_password)
        c.portal_status = PortalStatus.test
        c.stage = CandidateStage.assessment
        c.last_email_sent = datetime.now(timezone.utc)
        
        # Add email task to background
        background_tasks.add_task(
            send_portal_credentials,
            to_email=c.email,
            candidate_name=c.full_name,
            stage="test",
            login_url=settings.PORTAL_URL,
            username=c.email,
            password=raw_password,
        )
        results.append(cid)
        
    await db.commit()
    return {"success": True, "count": len(results), "message": f"Bulk Assessment invites queued for {len(results)} candidates."}


@router.post("/candidates/bulk/move-to-interview")
async def bulk_move_to_interview(
    data: BulkActionRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    admin: dict = Depends(get_current_user),
):
    """Bulk move candidates to interview stage and send emails."""
    results = []
    for cid in data.candidate_ids:
        c = await db.get(Candidate, cid)
        if not c:
            continue
            
        raw_password = generate_password()
        c.portal_password_hash = hash_password(raw_password)
        c.portal_status = PortalStatus.interview
        c.stage = CandidateStage.interview
        c.last_email_sent = datetime.now(timezone.utc)
        
        # Add email task to background
        background_tasks.add_task(
            send_portal_credentials,
            to_email=c.email,
            candidate_name=c.full_name,
            stage="interview",
            login_url=settings.PORTAL_URL,
            username=c.email,
            password=raw_password,
        )
        results.append(cid)
        
    await db.commit()
    return {"success": True, "count": len(results), "message": f"Bulk Interview invites queued for {len(results)} candidates."}


# ──────────────────────────────────────────────────────────────────────────────
# Assessment
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/assessment/generate")
async def generate_assessment(
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate a 20-question AI assessment based on the candidate's job role."""
    if current_user.get("role") != "candidate":
        raise HTTPException(status_code=403, detail="Candidate access only")

    c = await db.get(Candidate, current_user.get("candidate_id"))
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")
    if c.stage == CandidateStage.rejected:
        raise HTTPException(status_code=403, detail="Application closed. Assessment not available.")
    if c.portal_status not in (PortalStatus.test, PortalStatus.interview, PortalStatus.completed):
        raise HTTPException(status_code=403, detail="Assessment not available at your current stage")

    job = await db.get(Job, c.job_id) if c.job_id else None
    job_context = f"Job Title: {job.title}\n{job.description or ''}\nRequired Skills: {job.requirements or ''}" if job else f"General Software Engineer role"

    prompt = f"""You are an expert technical interviewer. Generate a precise 20-question technical assessment for the following job:

{job_context}

Return ONLY a valid JSON object with this exact structure (no markdown, no explanation):
{{
  "title": "Technical Assessment for <role>",
  "duration_minutes": 20,
  "questions": [
    {{
      "id": "q1",
      "type": "mcq",
      "question": "...",
      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "correct_answer": "A"
    }},
    {{
      "id": "q11",
      "type": "short_answer",
      "question": "...",
      "expected_keywords": ["keyword1", "keyword2"]
    }}
  ]
}}

Rules:
- Questions 1-12: Multiple choice (MCQ) with 4 options labeled A, B, C, D
- Questions 13-20: Short answer questions
- All questions must be highly relevant to the job description
- MCQ questions should test actual technical knowledge, not trivia
- Short answer questions should be open-ended and show problem-solving ability
- Vary difficulty: 30% easy, 50% medium, 20% hard"""

    try:
        raw = await _call_groq(prompt)
        # Extract JSON object from raw response text
        raw = raw.strip()
        m = re.search(r"\{[\s\S]*\}", raw)
        if m:
            raw = m.group(0)
        questions_data = json.loads(raw)
        return questions_data
    except Exception as e:
        logger.error(f"Assessment generation LLM error: {e}. Using structured fallback assessment.")
        # Fallback 20-question assessment so candidate assessment NEVER fails
        role_name = job.title if job else "Software Engineer"
        fallback_mcqs = [
            {"id": f"q{i+1}", "type": "mcq", "question": f"Question {i+1}: What is a primary design pattern or core best practice when building scaleable services in {role_name} environments?", "options": ["A. Modular separation of concerns", "B. Single monolith without indexing", "C. Avoiding error handling", "D. Hardcoding secrets"], "correct_answer": "A"}
            for i in range(12)
        ]
        fallback_shorts = [
            {"id": f"q{i+13}", "type": "short_answer", "question": f"Question {i+13}: Explain how you optimize database query performance, indexing, and connection management in production.", "expected_keywords": ["index", "query", "connection", "cache"]}
            for i in range(8)
        ]
        return {
            "title": f"Technical Assessment for {role_name}",
            "duration_minutes": 20,
            "questions": fallback_mcqs + fallback_shorts
        }


@router.post("/assessment/submit")
async def submit_assessment(
    data: AssessmentSubmit,
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Auto-grade assessment answers via AI and store the score."""
    if current_user.get("role") != "candidate":
        raise HTTPException(status_code=403, detail="Candidate access only")

    c = await db.get(Candidate, current_user.get("candidate_id"))
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")
    if c.stage == CandidateStage.rejected:
        raise HTTPException(status_code=403, detail="Application closed. Submission not allowed.")

    job = await db.get(Job, c.job_id) if c.job_id else None
    job_context = f"{job.title} - {job.description or ''}" if job else "Software Engineer"

    answers_text = "\n".join(
        f"Q{k}: {v}" for k, v in (data.answers or {}).items()
    )

    prompt = f"""You are grading a technical assessment for a '{job_context}' position.

The candidate's answers (question_id: answer):
{answers_text}

Auto-submitted: {data.auto_submitted}
Time taken: {data.duration_seconds or 'Unknown'} seconds

Grade each answer honestly on technical accuracy and completeness.
Return ONLY a valid JSON object (no markdown):
{{
  "score": <integer 0-100>,
  "feedback": "brief overall feedback string",
  "question_scores": {{"q1": <int 0-10>, ...}},
  "strengths": ["strength1", "strength2"],
  "weaknesses": ["weakness1", "weakness2"]
}}"""

    try:
        raw = await _call_groq(prompt)
        raw = raw.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        result = json.loads(raw)
        score = float(result.get("score", 50))
    except Exception as e:
        logger.error(f"Assessment grading error: {e}")
        score = 50
        result = {"score": 50, "feedback": "Auto-graded with partial credit", "error": str(e)}

    # Update candidate record
    c.ai_assessment_score = score
    c.attempt_count = (c.attempt_count or 0) + 1
    if data.auto_submitted:
        flags = list(c.cheat_flags or [])
        flags.append({"event": "auto_submitted", "timestamp": datetime.now(timezone.utc).isoformat()})
        c.cheat_flags = flags
    await db.commit()

    return {"score": score, "result": result}


@router.post("/assessment/cheat-flag")
async def record_cheat_flag(
    data: CheatFlagEvent,
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Record a proctoring violation event."""
    if current_user.get("role") != "candidate":
        raise HTTPException(status_code=403, detail="Candidate access only")

    c = await db.get(Candidate, current_user.get("candidate_id"))
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")

    flags = list(c.cheat_flags or [])
    flags.append({
        "event": data.event_type,
        "timestamp": data.timestamp or datetime.now(timezone.utc).isoformat(),
    })
    c.cheat_flags = flags
    await db.commit()
    return {"total_flags": len(flags)}


# ──────────────────────────────────────────────────────────────────────────────
# Interview
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/interview/questions")
async def generate_interview_questions(
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate 5-8 contextual interview questions based on test score and JD."""
    if current_user.get("role") != "candidate":
        raise HTTPException(status_code=403, detail="Candidate access only")

    c = await db.get(Candidate, current_user.get("candidate_id"))
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")
    if c.stage == CandidateStage.rejected:
        raise HTTPException(status_code=403, detail="Application closed. Interview not available.")
    if c.portal_status not in (PortalStatus.interview, PortalStatus.completed):
        raise HTTPException(status_code=403, detail="Interview not available at your current stage")

    job = await db.get(Job, c.job_id) if c.job_id else None
    job_context = f"Job Title: {job.title}\n{job.description or ''}\nRequirements: {job.requirements or ''}" if job else "Software Engineer role"

    assessment_context = (
        f"The candidate scored {c.ai_assessment_score:.0f}/100 on the technical assessment."
        if c.ai_assessment_score else "No prior assessment score available."
    )

    prompt = f"""You are an expert AI interviewer. Generate personalized interview questions for a candidate.

Job Context:
{job_context}

Additional Context:
{assessment_context}
Candidate skills: {', '.join(c.skills or [])}
Years of experience: {c.years_of_experience or 'Unknown'}

Generate EXACTLY 6 interview questions tailored to this candidate and role.
Return ONLY valid JSON (no markdown):
{{
  "questions": [
    {{
      "id": "iq1",
      "question": "...",
      "category": "technical|behavioral|situational|culture_fit",
      "follow_up": "optional follow-up question if needed"
    }}
  ]
}}

Rules:
- 3 technical questions specific to the job requirements
- 2 behavioral questions (STAR format situations)
- 1 culture/motivation question
- If the assessment score was low, probe those weak areas
- Questions should flow naturally in conversation"""

    try:
        raw = await _call_groq(prompt)
        raw = raw.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        questions_data = json.loads(raw)
        return questions_data
    except Exception as e:
        logger.error(f"Interview question generation error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate questions: {str(e)}")


@router.post("/interview/score")
async def score_interview(
    data: InterviewScoreRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Score the interview using LLM sentiment + competency analysis."""
    if current_user.get("role") != "candidate":
        raise HTTPException(status_code=403, detail="Candidate access only")

    c = await db.get(Candidate, current_user.get("candidate_id"))
    if not c:
        raise HTTPException(status_code=404, detail="Candidate not found")
    if c.stage == CandidateStage.rejected:
        raise HTTPException(status_code=403, detail="Application closed. Scoring not allowed.")

    job = await db.get(Job, c.job_id) if c.job_id else None
    job_context = f"{job.title}" if job else "Software Engineer"

    prompt = f"""You are an expert HR analyst. Evaluate the following interview transcript for a '{job_context}' position.

Transcript:
{data.transcript}

Analyze across these dimensions and return ONLY valid JSON (no markdown):
{{
  "sentiment_score": <integer 0-100, measures positivity/confidence/professionalism>,
  "competency_score": <integer 0-100, measures technical depth and relevance>,
  "communication_score": <integer 0-100, measures clarity and articulation>,
  "overall_score": <integer 0-100, weighted average>,
  "sentiment_label": "Excellent|Good|Average|Poor",
  "strengths": ["strength1", "strength2", "strength3"],
  "areas_for_improvement": ["area1", "area2"],
  "recommendation": "Highly Recommended|Recommended|Neutral|Not Recommended",
  "summary": "2-3 sentence overall evaluation of the candidate"
}}

Be fair but rigorous. Base scores purely on the transcript content."""

    try:
        raw = await _call_groq(prompt)
        raw = raw.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        result = json.loads(raw)
        score = float(result.get("overall_score", 50))
    except Exception as e:
        logger.error(f"Interview scoring error: {e}")
        score = 50
        result = {"overall_score": 50, "error": str(e)}

    # Save to candidate: sync both fields to ensure dashboard compatibility
    c.interview_score = score
    c.ai_interview_score = score
    c.interview_transcript = data.transcript
    c.portal_status = PortalStatus.completed
    await db.commit()

    return {"score": score, "result": result}
