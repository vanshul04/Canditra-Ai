"""Read-only candidate intelligence assembled from existing records.

No model writes, invented history, external URL fetching, or implicit score defaults.
Skill coverage is a documented heuristic, not an estimate of job performance.
"""
import json
import math
import re
from datetime import datetime, timezone

from app.schemas.candidate_twin import (
    CandidateTwin, Dimension, Evidence, Insight, IntelligenceSection,
    ScoreExplanation, SimulationResult, SkillGap, TimelineEvent,
)

DIMENSIONS = [
    "Technical Depth", "Problem Solving", "Communication", "Leadership",
    "Adaptability", "Project Depth", "Domain Knowledge", "Learning Velocity",
]
READINESS_METHOD = (
    "Required-skill evidence coverage (not proficiency): 100 × "
    "(matched skills + 0.5 × partial skills) / total required skills. "
    "Matched means both listed and mentioned in affirmative resume context; "
    "partial means only one source. Self-reports are not independent verification."
)
# Only used when the job has no structured required_skills. Coverage is disclosed.
SKILL_ALIASES = {
    "Python": ["python"], "FastAPI": ["fastapi"], "Docker": ["docker"],
    "Kubernetes": ["kubernetes", "k8s"], "AWS": ["aws", "amazon web services"],
    "System Design": ["system design"], "JavaScript": ["javascript"],
    "TypeScript": ["typescript"], "React": ["react", "reactjs", "react.js"],
    "Node.js": ["node.js", "nodejs"], "Java": ["java"], "SQL": ["sql"],
    "PostgreSQL": ["postgresql", "postgres"], "Redis": ["redis"],
    "C++": ["c++"], "C#": ["c#"], "Git": ["git"], "Azure": ["azure"],
    "Terraform": ["terraform"], "Go": ["golang"], "Leadership": ["leadership"],
    "Communication": ["communication"], "Machine Learning": ["machine learning"],
}


def valid_score(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value) if math.isfinite(value) and 0 <= value <= 100 else None


def strings(value):
    return [s.strip() for s in value if isinstance(s, str) and s.strip()] if isinstance(value, list) else []


def canonical(skill):
    normalized = skill.strip().casefold()
    for name, aliases in SKILL_ALIASES.items():
        if normalized in [name.casefold(), *aliases]:
            return name.casefold()
    return normalized


def mentions(text, skill):
    aliases = next((v + [k] for k, v in SKILL_ALIASES.items() if canonical(k) == canonical(skill)), [skill])
    return any(re.search(r"(?<![\w+#])" + re.escape(a) + r"(?![\w+#])", text, re.I) for a in aliases)


def affirmative(text):
    # Conservatively exclude uncertain, negated and aspirational sentences.
    return not re.search(
        r"\b(no|not|never|without|lack\w*|missing|learn\w*|plan\w*|want\w*|aspir\w*|"
        r"beginner|basic|limited|unfamiliar|haven't|don't|doesn't|cannot)\b", text, re.I
    )


def build_twin(candidate, job, submissions=(), interviews=()):
    evidence = []
    sections = []
    timeline = []
    limitations = [
        "Absence of evidence does not prove absence of ability. Recruiter review is required; this view makes no hiring decision.",
        "Existing AI scores are reproduced, not independently verified. Older agents may have stored fallback scores without provenance.",
        "Resume upload/analysis, portal assignment/submission, interview start and review timestamps, and status-change history are not fully persisted. Unknown dates stay unavailable.",
        "GitHub and portfolio links are references only; no external content is fetched or verified.",
    ]

    def add(source, value, kind):
        if value is None or value == "" or value == [] or value == {}:
            return None
        text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, default=str)
        eid = f"e{len(evidence) + 1}"
        evidence.append(Evidence(id=eid, source=source, text=text, kind=kind))
        return eid

    def section(title, ids):
        ids = [eid for eid in ids if eid]
        by_id = {e.id: e for e in evidence}
        sections.append(IntelligenceSection(
            title=title,
            insights=[Insight(text=by_id[eid].text, evidence_ids=[eid]) for eid in ids],
            unavailable_reason=None if ids else "Unavailable: no supporting information is stored.",
        ))

    def event(title, source, value, when=None, detail="Stored record; date unavailable."):
        eid = add(source, value, "profile")
        if eid:
            timeline.append(TimelineEvent(title=title, occurred_at=when, evidence_ids=[eid], detail=detail))

    prefix = f"candidates/{candidate.id}"
    profile_ids = []
    for field in ["full_name", "current_role", "current_company", "years_of_experience"]:
        profile_ids.append(add(f"{prefix}.{field}", getattr(candidate, field, None), "profile"))
    skill_ids = {canonical(s): add(f"{prefix}.skills[{i}]", s, "profile") for i, s in enumerate(strings(candidate.skills))}
    resume_ids = []
    # Exact excerpts; sentence boundaries preserve identifiers such as Node.js.
    for i, text in enumerate(re.split(r"\n+|(?<=[.!?])\s+", candidate.resume_text or "")):
        if text.strip():
            resume_ids.append(add(f"{prefix}.resume_text.excerpt[{i}]", text.strip(), "resume"))
    notes_id = add(f"{prefix}.notes", candidate.notes, "notes")
    transcript_id = add(f"{prefix}.interview_transcript", candidate.interview_transcript, "interview")
    portfolio_id = add(f"{prefix}.portfolio_url", candidate.portfolio_url, "profile")
    report = candidate.ai_report if isinstance(candidate.ai_report, dict) else {}
    report_id = add(f"{prefix}.ai_report", report, "ai_report")
    req_ids = {}
    if job:
        required = strings(job.required_skills)
        if required:
            for i, skill in enumerate(required):
                req_ids.setdefault(canonical(skill), (skill, add(f"jobs/{job.id}.required_skills[{i}]", skill, "job")))
        elif job.requirements:
            rid = add(f"jobs/{job.id}.requirements", job.requirements, "job")
            for skill in SKILL_ALIASES:
                if mentions(job.requirements, skill):
                    req_ids[canonical(skill)] = (skill, rid)
            limitations.append("Job required_skills is empty: only recognized skill names in requirements text are compared. This is partial requirements coverage; optional/negated mentions need recruiter review.")
        add(f"jobs/{job.id}.description", job.description, "job")
    if not req_ids:
        limitations.append("Skill comparison and simulation unavailable: no usable required skills are stored for this job.")

    by_id = {e.id: e for e in evidence}
    gaps = []
    for key, (skill, rid) in req_ids.items():
        matches = [eid for eid in resume_ids if mentions(by_id[eid].text, skill) and affirmative(by_id[eid].text)]
        listed = skill_ids.get(key)
        status = "matched" if listed and matches else "partial" if listed or matches else "missing"
        reason = {
            "matched": "Listed skill corroborated by affirmative resume text (self-reported, not verified proficiency).",
            "partial": "Only one type of affirmative evidence is available; depth is unverified.",
            "missing": "No affirmative evidence found in stored skills or resume; ability is unknown.",
        }[status]
        gaps.append(SkillGap(skill=skill, status=status, evidence_ids=([listed] if listed else []) + matches,
                             requirement_ids=[rid], reason=reason))

    section("Profile Intelligence", profile_ids)
    section("Technical Intelligence", list(skill_ids.values()))
    section("Experience", profile_ids[1:])
    for title, keywords in [
        ("Projects", r"\b(project|built|developed|implemented|created)\b"),
        ("Certifications", r"\b(certification|certified|certificate)\b"),
        ("Leadership", r"\b(led|managed|mentored|leadership)\b"),
        ("Learning Velocity", r"\b(learned|learnt|learning)\b"),
        ("Career Growth", r"\b(promoted|promotion|progression)\b"),
        ("Project Depth", r"\b(deployed|architecture|scaled|production)\b"),
        ("GitHub Information", r"github\.com/"),
    ]:
        ids = [eid for eid in resume_ids if re.search(keywords, by_id[eid].text, re.I)]
        if title == "GitHub Information" and portfolio_id and re.search(keywords, candidate.portfolio_url, re.I):
            ids.append(portfolio_id)
        section(title, ids)
    section("Portfolio Information", [portfolio_id] + [eid for eid in resume_ids if re.search(r"\bportfolio\b", by_id[eid].text, re.I)])
    section("Recruiter Notes", [notes_id])
    section("Communication Intelligence", [transcript_id])
    section("AI Evaluations (unverified)", [report_id])
    section("Experience Relevance", [
        add(f"{prefix}.ai_report.scores.experience", valid_score((report.get("scores") or {}).get("experience")) if isinstance(report.get("scores"), dict) else None, "ai_report")
    ])
    # No default risk_level: the model defaults it to low even without evaluation.
    risk_id = add(f"{prefix}.ai_risk_level", candidate.ai_risk_level, "ai_report")
    section("Risk Signals (review required)", [risk_id])
    section("Proctoring Observations (not proof of misconduct)", [
        add(f"{prefix}.cheat_flags", candidate.cheat_flags, "profile")
    ])

    assessment_ids = []
    problem_ids = []
    for submission, assessment in submissions:
        sp = f"assessment_submissions/{submission.id}"
        for field in ["answers", "feedback", "score"]:
            sid = add(f"{sp}.{field}", getattr(submission, field), "assessment")
            if sid:
                assessment_ids.append(sid)
                if assessment and getattr(assessment.assessment_type, "value", assessment.assessment_type) in ("logical_reasoning", "system_design", "coding"):
                    problem_ids.append(sid)
        if assessment:
            assessment_ids.append(add(f"assessments/{assessment.id}.questions", assessment.questions, "assessment"))
        for title, field in [("Assessment Started", "started_at"), ("Assessment Submitted", "submitted_at"), ("Assessment Graded", "graded_at")]:
            when = getattr(submission, field)
            if when:
                event(title, f"{sp}.{field}", when, when, "Recorded assessment timestamp.")
    interview_ids = [transcript_id] if transcript_id else []
    for interview in interviews:
        ip = f"interviews/{interview.id}"
        interview_ids.extend([add(f"{ip}.notes", interview.notes, "interview"), add(f"{ip}.score", interview.score, "interview")])
        if interview.created_at:
            event("Interview Scheduled", f"{ip}.created_at", interview.created_at, interview.created_at, "Scheduling record created; scheduled time is not proof the interview started.")
        if interview.completed_at:
            event("Interview Completed", f"{ip}.completed_at", interview.completed_at, interview.completed_at, "Recorded completion timestamp.")
    section("Assessment Results", assessment_ids)
    section("Interview Results", interview_ids)
    section("Problem Solving", problem_ids)
    section("Skill Gaps", [eid for gap in gaps if gap.status != "matched" for eid in gap.requirement_ids])

    score_specs = [
        ("resume", "Resume / AI Score", "ai_overall_score", candidate.ai_overall_score, resume_ids + ([report_id] if report_id else [])),
        ("assessment", "Assessment Score", "ai_assessment_score", candidate.ai_assessment_score, assessment_ids),
        ("interview", "Interview Score", "ai_interview_score", candidate.ai_interview_score, interview_ids),
    ]
    if candidate.ai_interview_score is None:
        score_specs[-1] = ("interview", "Interview Score", "interview_score", candidate.interview_score, interview_ids)
    if candidate.interview_score is not None and candidate.ai_interview_score is not None and candidate.interview_score != candidate.ai_interview_score:
        limitations.append("Stored interview scores disagree. The AI interview score is displayed; reconcile the existing records before using it.")
    scores = []
    for key, label, field, value, support in score_specs:
        score = valid_score(value)
        sid = add(f"{prefix}.{field}", value, "ai_report")
        explanation = ScoreExplanation(
            key=key, label=label, score=score, evidence_ids=[sid] if sid else [],
            supporting_evidence_ids=[s for s in support if s],
            missing_skills=[g.skill for g in gaps if g.status == "missing"],
            confidence_reason="Low: stored scores lack a verifiable scoring rubric and source-level rationale.",
            limitation="Supporting evidence is context, not a reconstruction of the original score. Factors describe role-evidence coverage or AI-selected source excerpts, not exact numerical contributions. Missing skills refer to job evidence coverage, not proven inability.",
        )
        if key == "resume":
            explanation.positive_factors = [
                Insight(text=f"Role requirement {g.skill} has corroborating self-reported skill and resume evidence; proficiency is unverified.",
                        evidence_ids=g.requirement_ids + g.evidence_ids)
                for g in gaps if g.status == "matched"
            ]
            explanation.negative_factors = [
                Insight(text=f"Role requirement {g.skill}: {g.reason}", evidence_ids=g.requirement_ids + g.evidence_ids)
                for g in gaps if g.status != "matched"
            ]
        scores.append(explanation)
    dna = [Dimension(name=name) for name in DIMENSIONS]
    # Do not relabel technical match, soft skills or growth as unrelated DNA dimensions.
    for dimension in dna:
        key = dimension.name.lower().replace(" ", "_")
        value = valid_score(report.get("scores", {}).get(key)) if isinstance(report.get("scores"), dict) else None
        if value is not None:
            did = add(f"{prefix}.ai_report.scores.{key}", value, "ai_report")
            dimension.score = value
            dimension.evidence_ids = [did]
            dimension.basis = "Stored dimension-specific AI evaluation; source reasoning may be unavailable."

    if candidate.created_at:
        event("Candidate Added", f"{prefix}.created_at", candidate.created_at, candidate.created_at, "Candidate record creation, not an inferred resume upload date.")
    if candidate.resume_url or candidate.resume_text:
        event("Resume Available", f"{prefix}.resume_url" if candidate.resume_url else f"{prefix}.resume_text", candidate.resume_url or "Resume text is stored; see resume excerpts.")
    if report:
        event("Resume Analysis Available", f"{prefix}.ai_report", "Stored AI report is available; analysis timestamp is unavailable.")
    if candidate.notes:
        event("Recruiter Notes Available", f"{prefix}.notes", candidate.notes)
    if candidate.ai_assessment_score is not None:
        event("Assessment Result Available", f"{prefix}.ai_assessment_score", candidate.ai_assessment_score)
    if candidate.interview_transcript:
        event("Interview Transcript Available", f"{prefix}.interview_transcript", "Stored transcript is available; completion timestamp is unavailable.")
    if candidate.stage:
        event("Current Status", f"{prefix}.stage", getattr(candidate.stage, "value", candidate.stage), detail="Current status only. Status-change history is unavailable.")
    timeline.sort(key=lambda e: e.occurred_at.replace(tzinfo=e.occurred_at.tzinfo or timezone.utc).timestamp() if e.occurred_at else float("inf"))
    path = [Insight(text=f"Develop {g.skill}: complete focused practice, build a role-relevant project, and validate with an assessment.",
                    evidence_ids=g.requirement_ids) for g in gaps if g.status != "matched"][:5]
    readiness = round(100 * sum({"matched": 1, "partial": 0.5, "missing": 0}[g.status] for g in gaps) / len(gaps), 1) if gaps else None
    return CandidateTwin(
        candidate_id=candidate.id, candidate_name=candidate.full_name, job_title=job.title if job else None,
        generated_at=datetime.now(timezone.utc), evidence=evidence, sections=sections,
        career_dna=dna, scores=scores, skill_gaps=gaps, development_path=path,
        technical_readiness=readiness, readiness_method=READINESS_METHOD, timeline=timeline, limitations=limitations,
    )


def simulate(twin, requested_skills):
    if not twin.skill_gaps or twin.technical_readiness is None:
        raise ValueError("Simulation unavailable: job required skills are unavailable.")
    requested = {canonical(skill) for skill in requested_skills}
    gaps = {canonical(g.skill): g for g in twin.skill_gaps}
    if not requested.issubset(gaps):
        raise ValueError("Select only skills in this candidate's job requirement comparison.")
    total = sum(1 if key in requested else {"matched": 1, "partial": 0.5, "missing": 0}[g.status] for key, g in gaps.items())
    simulated = round(100 * total / len(gaps), 1)
    return SimulationResult(
        current_readiness=twin.technical_readiness, simulated_readiness=simulated,
        change=round(simulated - twin.technical_readiness, 1),
        skills=[g.skill for key, g in gaps.items() if key in requested],
        evidence=[e for e in twin.evidence if e.id in {eid for key, g in gaps.items() if key in requested for eid in g.requirement_ids}],
        reasons=[Insight(text=f"Assume {g.skill} gains full supporting evidence because it is a listed role requirement. This assumption is not a fact about the candidate.", evidence_ids=g.requirement_ids)
                 for key, g in gaps.items() if key in requested],
        method=READINESS_METHOD + " Selected skills receive weight 1 under the explicit proficiency/evidence assumption. No LLM or predictive model is used for the calculation.",
    )
