"""Interview Agent — powered by Groq (Free LLaMA 3.3 70B)."""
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


GEN_SYSTEM = """Generate exactly 5 interview questions for the given role and level.
Return ONLY a valid JSON array — no markdown, no extra text.
Format: [{"id":1,"type":"Behavioral","question":"...","what_we_test":"..."},...]
Include exactly: 1 Behavioral, 2 Technical, 1 Situational, 1 Culture Fit."""

EVAL_SYSTEM = """You are an expert AI Interview Evaluator. Evaluate the candidate answers.
Respond EXACTLY in this format:
SCORES:
Communication: [number]
Technical Depth: [number]
Problem Solving: [number]
Culture Fit: [number]
Overall: [number]

EVALUATION:
[4-5 sentences holistic assessment]

VERDICT: [STRONG_HIRE/HIRE/BORDERLINE/NO_HIRE]
CONFIDENCE: [HIGH/MEDIUM/LOW]"""


def _score(text: str, key: str) -> float:
    m = re.search(rf"{key}:\s*(\d+)", text, re.IGNORECASE)
    return float(m.group(1)) if m else 0.0


async def generate_questions(role: str, level: str) -> list:
    raw = await _call(GEN_SYSTEM, f"Role: {role}\nLevel: {level}")
    clean = raw.replace("```json", "").replace("```", "").strip()
    return json.loads(clean)


async def evaluate_interview(role: str, level: str, questions: list, answers: dict) -> dict:
    qa = "\n\n".join(
        f"Q{q['id']} [{q['type']}]: {q['question']}\nAnswer: {answers.get(str(q['id']), '(no answer)')}"
        for q in questions
    )
    raw = await _call(EVAL_SYSTEM, f"Role: {role} ({level})\n\n{qa}")
    verdict    = re.search(r"VERDICT:\s*([A-Z_]+)", raw)
    confidence = re.search(r"CONFIDENCE:\s*([A-Z]+)", raw)
    return {
        "raw_output": raw,
        "scores": {
            "communication":   _score(raw, "Communication"),
            "technical_depth": _score(raw, "Technical Depth"),
            "problem_solving": _score(raw, "Problem Solving"),
            "culture_fit":     _score(raw, "Culture Fit"),
            "overall":         _score(raw, "Overall"),
        },
        "verdict":    verdict.group(1) if verdict else "",
        "confidence": confidence.group(1) if confidence else "",
    }
