"""Recruitment Agent — powered by Groq (Free LLaMA 3.3 70B)."""
import re, json
import httpx
from app.core.config import settings

SYSTEM_PROMPT = """You are an expert AI Recruitment Agent. Analyze candidate resumes against job descriptions.

Score across 5 dimensions (0-100): Technical Match, Experience Level, Education Fit, Soft Skills, Growth Potential.
Also provide Overall Score (0-100), summary, strengths, gaps, and recommendation.

Respond EXACTLY in this format:
SCORES:
Technical Match: [number]
Experience Level: [number]
Education Fit: [number]
Soft Skills: [number]
Growth Potential: [number]
Overall: [number]

SUMMARY:
[3 sentences max]

REVIEW_FEEDBACK:
[Explain why the score was given. Specifically mention what matches and what is MISSING/GAPS in the resume.]

STRENGTHS:
- [strength 1]
- [strength 2]
- [strength 3]

GAPS:
- [gap 1]
- [gap 2]

RECOMMENDATION: [REJECT/PHONE_SCREEN/TECHNICAL_INTERVIEW/FINAL_ROUND/IMMEDIATE_OFFER]
RISK: [LOW/MEDIUM/HIGH]"""


def _score(text: str, key: str) -> float:
    m = re.search(rf"{key}:\s*(\d+)", text, re.IGNORECASE)
    return float(m.group(1)) if m else 0.0


async def analyze_candidate(resume_text: str, job_description: str) -> dict:
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(
            f"{settings.GROQ_BASE_URL}/chat/completions",
            headers={
                "Authorization": f"Bearer {settings.GROQ_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": settings.GROQ_MODEL,
                "max_tokens": settings.GROQ_MAX_TOKENS,
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": f"JOB DESCRIPTION:\n{job_description}\n\nCANDIDATE RESUME:\n{resume_text}"},
                ],
            },
        )
        response.raise_for_status()
        raw = response.json()["choices"][0]["message"]["content"]

    rec = re.search(r"RECOMMENDATION:\s*([A-Z_]+)", raw)
    risk = re.search(r"RISK:\s*([A-Z]+)", raw)
    feedback = re.search(r"REVIEW_FEEDBACK:\s*(.*?)(?=\n\n|\nSTRENGTHS|\nSTRENGTHS:)", raw, re.DOTALL)
    
    return {
        "raw_output": raw,
        "scores": {
            "technical":   _score(raw, "Technical Match"),
            "experience":  _score(raw, "Experience Level"),
            "education":   _score(raw, "Education Fit"),
            "soft_skills": _score(raw, "Soft Skills"),
            "growth":      _score(raw, "Growth Potential"),
            "overall":     _score(raw, "Overall"),
        },
        "review_feedback": feedback.group(1).strip() if feedback else "",
        "recommendation": rec.group(1) if rec else "",
        "risk_level":     risk.group(1).lower() if risk else "medium",
    }
