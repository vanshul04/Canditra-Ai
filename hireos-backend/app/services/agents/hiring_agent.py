"""Hiring Decision Agent — powered by Groq (Free LLaMA 3.3 70B)."""
import re
import httpx
from app.core.config import settings

SYSTEM = """You are the final Hiring Decision Agent. Synthesize all agent scores and make the definitive hiring recommendation.

Respond EXACTLY in this format:
FINAL_SCORE: [0-100]
DECISION: [STRONG_HIRE/HIRE/HOLD/REJECT]
CONFIDENCE: [HIGH/MEDIUM/LOW]
RISK_LEVEL: [LOW/MEDIUM/HIGH]

OFFER_PACKAGE:
- Suggested Level: [Junior/Mid/Senior/Lead/Principal]
- Salary Range: [$X - $Y]
- Equity: [%]
- Start Timeline: [Immediate/2 weeks/1 month]

RATIONALE:
[3-4 sentences explaining the decision]

ACTION_ITEMS:
- [action 1]
- [action 2]
- [action 3]"""


async def make_decision(
    candidate_name: str, role: str, experience: str,
    resume_score: float, interview_score: float, assessment_score: float,
    hr_notes: str = "",
) -> dict:
    composite = round((resume_score + interview_score + assessment_score) / 3, 1)

    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(
            f"{settings.GROQ_BASE_URL}/chat/completions",
            headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}", "Content-Type": "application/json"},
            json={
                "model": settings.GROQ_MODEL,
                "max_tokens": settings.GROQ_MAX_TOKENS,
                "messages": [
                    {"role": "system", "content": SYSTEM},
                    {"role": "user", "content": (
                        f"Candidate: {candidate_name}\nRole: {role}\nExperience: {experience}\n\n"
                        f"Agent Scores:\n"
                        f"- Recruitment Agent (Resume): {resume_score}/100\n"
                        f"- Interview Agent: {interview_score}/100\n"
                        f"- Assessment Agent: {assessment_score}/100\n"
                        f"- Composite Average: {composite}/100\n\n"
                        f"HR Notes: {hr_notes or 'None'}"
                    )},
                ],
            },
        )
        r.raise_for_status()
        raw = r.json()["choices"][0]["message"]["content"]

    score_m    = re.search(r"FINAL_SCORE:\s*(\d+)", raw)
    decision_m = re.search(r"DECISION:\s*([A-Z_]+)", raw)
    conf_m     = re.search(r"CONFIDENCE:\s*([A-Z]+)", raw)
    risk_m     = re.search(r"RISK_LEVEL:\s*([A-Z]+)", raw)

    return {
        "raw_output":  raw,
        "final_score": float(score_m.group(1)) if score_m else composite,
        "decision":    decision_m.group(1) if decision_m else "",
        "confidence":  conf_m.group(1) if conf_m else "",
        "risk_level":  risk_m.group(1).lower() if risk_m else "medium",
    }
