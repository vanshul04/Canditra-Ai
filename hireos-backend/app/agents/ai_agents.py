"""
HireOS – AI Agents Service
All Claude API interactions for the 4 core agents.
"""
import anthropic
import json
import re
from typing import Dict, List, Any, Optional
from app.core.config import settings

client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
MODEL = "claude-sonnet-4-20250514"


def _extract_number(text: str, key: str) -> float:
    """Extract a numeric value from agent output text."""
    pattern = rf"{re.escape(key)}:\s*(\d+(?:\.\d+)?)"
    m = re.search(pattern, text, re.IGNORECASE)
    return float(m.group(1)) if m else 0.0


def _extract_text(text: str, key: str) -> str:
    pattern = rf"{re.escape(key)}:\s*([A-Z_\/]+)"
    m = re.search(pattern, text, re.IGNORECASE)
    return m.group(1).strip() if m else ""


def _extract_list(text: str, section: str) -> List[str]:
    """Extract a bullet-point list under a section header."""
    pattern = rf"{re.escape(section)}:\s*\n((?:\s*[-•*]\s*.+\n?)+)"
    m = re.search(pattern, text, re.IGNORECASE)
    if not m:
        return []
    items = re.findall(r"[-•*]\s*(.+)", m.group(1))
    return [i.strip() for i in items]


# ─── AGENT 1: Recruitment ─────────────────────────────────────────────────────
RECRUITMENT_SYSTEM = """You are an expert AI Recruitment Agent for a world-class tech company.
Analyze the resume against the job description with precision and objectivity.

Output EXACTLY in this format (no markdown, no extra text):
SCORES:
Technical Match: [0-100]
Experience Level: [0-100]
Education Fit: [0-100]
Soft Skills: [0-100]
Growth Potential: [0-100]
Overall: [0-100]

SUMMARY:
[3 sentences]

STRENGTHS:
- [strength 1]
- [strength 2]
- [strength 3]

GAPS:
- [gap 1]
- [gap 2]

RECOMMENDATION: [REJECT|PHONE_SCREEN|TECHNICAL_INTERVIEW|FINAL_ROUND|IMMEDIATE_OFFER]
RISK: [LOW|MEDIUM|HIGH]"""


async def screen_resume(job_description: str, resume_text: str) -> Dict[str, Any]:
    """Agent 1: Screen a resume against a job description."""
    message = client.messages.create(
        model=MODEL,
        max_tokens=1000,
        system=RECRUITMENT_SYSTEM,
        messages=[{
            "role": "user",
            "content": f"JOB DESCRIPTION:\n{job_description}\n\nCANDIDATE RESUME:\n{resume_text}"
        }]
    )
    raw = message.content[0].text

    return {
        "technical_score": _extract_number(raw, "Technical Match"),
        "experience_score": _extract_number(raw, "Experience Level"),
        "education_score": _extract_number(raw, "Education Fit"),
        "soft_skills_score": _extract_number(raw, "Soft Skills"),
        "growth_score": _extract_number(raw, "Growth Potential"),
        "overall_score": _extract_number(raw, "Overall"),
        "risk_level": _extract_text(raw, "RISK"),
        "recommendation": _extract_text(raw, "RECOMMENDATION"),
        "summary": _extract_section(raw, "SUMMARY"),
        "strengths": _extract_list(raw, "STRENGTHS"),
        "gaps": _extract_list(raw, "GAPS"),
        "raw_output": raw,
    }


def _extract_section(text: str, section: str) -> str:
    """Extract a free-text section between two headers."""
    pattern = rf"{section}:\s*\n([\s\S]+?)(?:\n[A-Z_]+:|$)"
    m = re.search(pattern, text)
    return m.group(1).strip() if m else ""


# ─── AGENT 2: Interview ───────────────────────────────────────────────────────
QUESTION_GEN_SYSTEM = """You are an AI Interview Agent. Generate exactly 5 interview questions.
Return ONLY valid JSON array. No markdown, no preamble. Format:
[{"id":1,"type":"Behavioral","question":"...","what_we_test":"..."},
 {"id":2,"type":"Technical","question":"...","what_we_test":"..."},
 {"id":3,"type":"Technical","question":"...","what_we_test":"..."},
 {"id":4,"type":"Situational","question":"...","what_we_test":"..."},
 {"id":5,"type":"Culture Fit","question":"...","what_we_test":"..."}]"""

EVAL_SYSTEM = """You are an expert AI Interview Evaluator. Evaluate candidate answers.
Output EXACTLY in this format:
SCORES:
Communication: [0-100]
Technical Depth: [0-100]
Problem Solving: [0-100]
Culture Fit: [0-100]
Overall: [0-100]

EVALUATION:
[4-5 sentences holistic evaluation]

VERDICT: [STRONG_HIRE|HIRE|BORDERLINE|NO_HIRE]
CONFIDENCE: [HIGH|MEDIUM|LOW]"""


async def generate_interview_questions(role: str, level: str) -> List[Dict]:
    """Agent 2: Generate tailored interview questions."""
    message = client.messages.create(
        model=MODEL,
        max_tokens=800,
        system=QUESTION_GEN_SYSTEM,
        messages=[{"role": "user", "content": f"Role: {role}\nLevel: {level}"}]
    )
    raw = message.content[0].text
    clean = raw.replace("```json", "").replace("```", "").strip()
    return json.loads(clean)


async def evaluate_interview(
    role: str,
    level: str,
    questions: List[Dict],
    answers: Dict[str, str]
) -> Dict[str, Any]:
    """Agent 2: Evaluate candidate answers and score the interview."""
    qa_text = "\n\n".join(
        f"Q{q['id']} [{q['type']}]: {q['question']}\nAnswer: {answers.get(str(q['id']), '(no answer)')}"
        for q in questions
    )
    message = client.messages.create(
        model=MODEL,
        max_tokens=1000,
        system=EVAL_SYSTEM,
        messages=[{
            "role": "user",
            "content": f"Role: {role} ({level})\n\nInterview Q&A:\n{qa_text}"
        }]
    )
    raw = message.content[0].text

    return {
        "communication_score": _extract_number(raw, "Communication"),
        "technical_depth_score": _extract_number(raw, "Technical Depth"),
        "problem_solving_score": _extract_number(raw, "Problem Solving"),
        "culture_fit_score": _extract_number(raw, "Culture Fit"),
        "overall_score": _extract_number(raw, "Overall"),
        "verdict": _extract_text(raw, "VERDICT"),
        "confidence": _extract_text(raw, "CONFIDENCE"),
        "evaluation_text": _extract_section(raw, "EVALUATION"),
        "raw_output": raw,
    }


# ─── AGENT 3: Assessment ──────────────────────────────────────────────────────
ASSESSMENT_GEN_SYSTEM = """You are an AI Assessment Agent. Create a technical assessment.
Return ONLY valid JSON. No markdown. Format:
{"title":"...","duration":"30 minutes","instructions":"...","questions":[
  {"id":1,"type":"...","question":"...","points":40,"hint":"..."},
  {"id":2,"type":"...","question":"...","points":35,"hint":"..."},
  {"id":3,"type":"...","question":"...","points":25,"hint":"..."}
]}
Total points must equal 100. Make questions realistic and challenging."""

GRADING_SYSTEM = """You are an expert technical grader. Grade the candidate's assessment.
Output EXACTLY in this format:
SCORES:
Q1: [0 to q1_points]
Q2: [0 to q2_points]
Q3: [0 to q3_points]
Total: [0-100]
Technical Accuracy: [0-100]
Code Quality: [0-100]
Problem Solving: [0-100]

FEEDBACK:
[Detailed feedback for each question, 2-3 sentences each]

PLAGIARISM_RISK: [LOW|MEDIUM|HIGH]
GRADE: [A|B|C|D|F]"""


async def generate_assessment(role: str, assessment_type: str) -> Dict[str, Any]:
    """Agent 3: Generate a role-specific assessment."""
    message = client.messages.create(
        model=MODEL,
        max_tokens=1000,
        system=ASSESSMENT_GEN_SYSTEM,
        messages=[{
            "role": "user",
            "content": f"Role: {role}\nAssessment Type: {assessment_type}"
        }]
    )
    raw = message.content[0].text
    clean = raw.replace("```json", "").replace("```", "").strip()
    return json.loads(clean)


async def grade_assessment(
    role: str,
    assessment_type: str,
    questions: List[Dict],
    answers: Dict[str, str]
) -> Dict[str, Any]:
    """Agent 3: Auto-grade submitted answers."""
    qa_text = "\n\n".join(
        f"Q{q['id']} [{q['points']}pts]: {q['question']}\nAnswer: {answers.get(str(q['id']), '(blank)')}"
        for q in questions
    )
    message = client.messages.create(
        model=MODEL,
        max_tokens=1000,
        system=GRADING_SYSTEM,
        messages=[{
            "role": "user",
            "content": f"Role: {role} | Type: {assessment_type}\n\n{qa_text}"
        }]
    )
    raw = message.content[0].text

    return {
        "q1_score": _extract_number(raw, "Q1"),
        "q2_score": _extract_number(raw, "Q2"),
        "q3_score": _extract_number(raw, "Q3"),
        "total_score": _extract_number(raw, "Total"),
        "technical_accuracy": _extract_number(raw, "Technical Accuracy"),
        "code_quality": _extract_number(raw, "Code Quality"),
        "problem_solving": _extract_number(raw, "Problem Solving"),
        "feedback": _extract_section(raw, "FEEDBACK"),
        "plagiarism_risk": _extract_text(raw, "PLAGIARISM_RISK"),
        "grade": _extract_text(raw, "GRADE"),
        "raw_output": raw,
    }


# ─── AGENT 4: Hiring Decision ─────────────────────────────────────────────────
HIRING_SYSTEM = """You are the final Hiring Decision Agent for a world-class tech company.
Synthesize all agent scores and make the ultimate hiring recommendation.

Output EXACTLY in this format:
FINAL_SCORE: [0-100]
DECISION: [STRONG_HIRE|HIRE|HOLD|REJECT]
CONFIDENCE: [HIGH|MEDIUM|LOW]
RISK_LEVEL: [LOW|MEDIUM|HIGH]

OFFER_PACKAGE:
- Suggested Level: [Junior|Mid|Senior|Lead|Principal]
- Salary Range: [$X - $Y]
- Equity: [%]
- Start Timeline: [Immediate|2 weeks|1 month]

RATIONALE:
[3-4 sentences explaining the decision]

ACTION_ITEMS:
- [action 1]
- [action 2]
- [action 3]"""


async def make_hiring_decision(
    candidate_name: str,
    role: str,
    experience_years: str,
    resume_score: float,
    interview_score: float,
    assessment_score: float,
    hr_notes: Optional[str] = None,
) -> Dict[str, Any]:
    """Agent 4: Make the final hiring decision."""
    message = client.messages.create(
        model=MODEL,
        max_tokens=1000,
        system=HIRING_SYSTEM,
        messages=[{
            "role": "user",
            "content": (
                f"Candidate: {candidate_name}\n"
                f"Role: {role}\n"
                f"Experience: {experience_years}\n\n"
                f"Agent Scores:\n"
                f"- Recruitment Agent (Resume): {resume_score}/100\n"
                f"- Interview Agent: {interview_score}/100\n"
                f"- Assessment Agent: {assessment_score}/100\n\n"
                f"HR Notes: {hr_notes or 'None'}"
            )
        }]
    )
    raw = message.content[0].text

    # Parse offer package fields
    def _offer_field(key: str) -> str:
        m = re.search(rf"- {re.escape(key)}:\s*(.+)", raw, re.IGNORECASE)
        return m.group(1).strip() if m else ""

    return {
        "final_score": _extract_number(raw, "FINAL_SCORE"),
        "decision": _extract_text(raw, "DECISION"),
        "confidence": _extract_text(raw, "CONFIDENCE"),
        "risk_level": _extract_text(raw, "RISK_LEVEL"),
        "suggested_level": _offer_field("Suggested Level"),
        "salary_range": _offer_field("Salary Range"),
        "equity": _offer_field("Equity"),
        "start_timeline": _offer_field("Start Timeline"),
        "rationale": _extract_section(raw, "RATIONALE"),
        "action_items": _extract_list(raw, "ACTION_ITEMS"),
        "raw_output": raw,
    }
