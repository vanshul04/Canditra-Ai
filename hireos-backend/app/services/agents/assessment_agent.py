"""Assessment Agent — powered by Groq (Free LLaMA 3.3 70B)."""
import re, json
import httpx
from app.core.config import settings


async def _call(system: str, user: str) -> str:
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(
            f"{settings.GROQ_BASE_URL}/chat/completions",
            headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}", "Content-Type": "application/json"},
            json={
                "model": settings.GROQ_MODEL,
                "max_tokens": settings.GROQ_MAX_TOKENS,
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user",   "content": user},
                ],
            },
        )
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]


GEN_SYSTEM = """Create a technical assessment. Return ONLY valid JSON — no markdown, no extra text.
Format: {"title":"...","duration":"30 minutes","instructions":"...","questions":[{"id":1,"type":"...","question":"...","points":20,"hint":"..."}]}
Exactly 3 questions totaling 100 points."""

GRADE_SYSTEM = """Grade the candidate assessment answers. Respond EXACTLY:
SCORES:
Q1: [points earned]
Q2: [points earned]
Q3: [points earned]
Total: [0-100]
Technical Accuracy: [0-100]
Code Quality: [0-100]
Problem Solving: [0-100]

FEEDBACK:
[Detailed feedback for each question, 2-3 sentences each]

PLAGIARISM_RISK: [LOW/MEDIUM/HIGH]
GRADE: [A/B/C/D/F]"""


def _score(text: str, key: str) -> float:
    m = re.search(rf"{key}:\s*(\d+)", text, re.IGNORECASE)
    return float(m.group(1)) if m else 0.0


async def generate_assessment(role: str, assessment_type: str) -> dict:
    raw = await _call(GEN_SYSTEM, f"Role: {role}\nType: {assessment_type}")
    clean = raw.replace("```json", "").replace("```", "").strip()
    return json.loads(clean)


async def grade_submission(role: str, assessment_type: str, questions: list, answers: dict) -> dict:
    qa = "\n\n".join(
        f"Q{q['id']} [{q.get('points', 0)}pts]: {q['question']}\nAnswer: {answers.get(str(q['id']), '(blank)')}"
        for q in questions
    )
    raw = await _call(GRADE_SYSTEM, f"Role: {role} | Type: {assessment_type}\n\n{qa}")
    grade = re.search(r"GRADE:\s*([A-F])", raw)
    risk  = re.search(r"PLAGIARISM_RISK:\s*([A-Z]+)", raw)
    return {
        "raw_output": raw,
        "scores": {
            "q1": _score(raw, "Q1"), "q2": _score(raw, "Q2"), "q3": _score(raw, "Q3"),
            "total":              _score(raw, "Total"),
            "technical_accuracy": _score(raw, "Technical Accuracy"),
            "code_quality":       _score(raw, "Code Quality"),
            "problem_solving":    _score(raw, "Problem Solving"),
        },
        "grade":           grade.group(1) if grade else "",
        "plagiarism_risk": risk.group(1).lower() if risk else "low",
    }
