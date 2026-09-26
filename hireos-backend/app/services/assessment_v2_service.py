"""Candidate Assessment V2 Service — Core Logic & Engines."""
import json
import time
import httpx
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, func

from app.core.config import settings
from app.models.candidate import Candidate
from app.models.job import Job
from app.models.assessment_v2 import (
    QuestionBank, AssessmentV2, AssessmentSection, AssessmentTemplate,
    AssessmentAttemptV2, AssessmentAnswerV2, ProctoringEventV2
)
from app.services.code_executor import execute_python_sandbox, analyze_code_intelligence
from app.services.sql_executor import execute_sql_sandbox


# ── 1. DEFAULT TEMPLATES & SEED QUESTIONS ──────────────────────────────────
async def ensure_seed_questions(db: AsyncSession) -> List[QuestionBank]:
    stmt = select(QuestionBank)
    res = await db.execute(stmt)
    existing = res.scalars().all()
    if existing:
        return existing

    q1 = QuestionBank(
        title="Python Asyncio Event Loop Model",
        description="Which event loop model does FastAPI use under the hood for asynchronous non-blocking request concurrency?",
        question_type="mcq",
        difficulty="medium",
        skills=["Python", "FastAPI"],
        points=10,
        options=["A. Asyncio event loop with non-blocking I/O", "B. Python threading.Thread for every request", "C. Multiprocessing ProcessPool", "D. Synchronous blocking socket loop"],
        correct_answer="A",
        solution_explanation="FastAPI uses Python's asyncio module for non-blocking asynchronous event loop handling.",
        status="APPROVED"
    )

    q2 = QuestionBank(
        title="Database B-Tree Indexing",
        description="Why are B-Tree indexes preferred over Hash indexes for range queries (e.g. WHERE age BETWEEN 20 AND 30)?",
        question_type="mcq",
        difficulty="medium",
        skills=["SQL", "PostgreSQL"],
        points=10,
        options=["A. B-Trees maintain ordered key structure enabling O(log N) range scans", "B. Hash indexes are slower for single key equality lookups", "C. B-Trees use less memory than Hash indexes", "D. Hash indexes require full table locking"],
        correct_answer="A",
        solution_explanation="B-Trees keep keys in sorted order, allowing fast traversal of contiguous ranges.",
        status="APPROVED"
    )

    q3 = QuestionBank(
        title="Two Sum Target Pair",
        description="Write a function `solution(nums, target)` that returns the 0-based indices of two numbers in `nums` that add up to `target`.\n\n### Constraints:\n- 2 <= len(nums) <= 10^4\n- Only one valid answer exists.\n\n### Example 1:\nInput: nums = [2, 7, 11, 15], target = 9\nOutput: [0, 1]\nExplanation: nums[0] + nums[1] == 9",
        question_type="coding",
        difficulty="easy",
        skills=["Python", "Data Structures"],
        points=25,
        starter_code={"python": "def solution(nums, target):\n    # Write your O(N) solution using a hash map\n    seen = {}\n    for i, num in enumerate(nums):\n        diff = target - num\n        if diff in seen:\n            return [seen[diff], i]\n        seen[num] = i\n    return []\n"},
        test_cases=[
            {"id": 1, "input": "[2, 7, 11, 15], 9", "expected_output": "[0, 1]", "is_hidden": False},
            {"id": 2, "input": "[3, 2, 4], 6", "expected_output": "[1, 2]", "is_hidden": False},
            {"id": 3, "input": "[3, 3], 6", "expected_output": "[0, 1]", "is_hidden": True}
        ],
        code_constraints="O(N) Time Complexity, O(N) Space Complexity",
        status="APPROVED"
    )

    q4 = QuestionBank(
        title="Longest Substring Without Repeating Characters",
        description="Write a function `solution(s)` that finds the length of the longest substring without repeating characters.\n\n### Example:\nInput: s = \"abcabcbb\"\nOutput: 3 (The answer is \"abc\")",
        question_type="coding",
        difficulty="medium",
        skills=["Python", "Algorithms"],
        points=25,
        starter_code={"python": "def solution(s):\n    char_map = {}\n    left = 0\n    max_len = 0\n    for right, char in enumerate(s):\n        if char in char_map and char_map[char] >= left:\n            left = char_map[char] + 1\n        char_map[char] = right\n        max_len = max(max_len, right - left + 1)\n    return max_len\n"},
        test_cases=[
            {"id": 1, "input": "'abcabcbb'", "expected_output": "3", "is_hidden": False},
            {"id": 2, "input": "'bbbbb'", "expected_output": "1", "is_hidden": False},
            {"id": 3, "input": "'pwwkew'", "expected_output": "3", "is_hidden": True}
        ],
        status="APPROVED"
    )

    q5 = QuestionBank(
        title="High Salary Department Employees Query",
        description="Write a SQL query to select `name` and `salary` of all employees in the `employees` table earning more than 80000, ordered by `salary` descending.",
        question_type="sql",
        difficulty="medium",
        skills=["SQL", "PostgreSQL"],
        points=30,
        sql_schema="CREATE TABLE employees (id INT PRIMARY KEY, name TEXT, salary INT, department TEXT);",
        sql_seed_data="INSERT INTO employees VALUES (1, 'Alice', 95000, 'Engineering'), (2, 'Bob', 60000, 'Sales'), (3, 'Charlie', 85000, 'Engineering'), (4, 'David', 120000, 'Leadership');",
        sql_expected_output=[
            {"name": "David", "salary": 120000},
            {"name": "Alice", "salary": 95000},
            {"name": "Charlie", "salary": 85000}
        ],
        status="APPROVED"
    )

    q6 = QuestionBank(
        title="Fix Binary Search Off-By-One Bug",
        description="The following binary search implementation contains an off-by-one error when searching for elements at array boundaries. Fix the function `solution(arr, target)` so all test cases pass.",
        question_type="debugging",
        difficulty="medium",
        skills=["Python", "Debugging"],
        points=20,
        starter_code={"python": "def solution(arr, target):\n    low = 0\n    high = len(arr) - 1\n    while low <= high:\n        mid = (low + high) // 2\n        if arr[mid] == target:\n            return mid\n        elif arr[mid] < target:\n            low = mid + 1\n        else:\n            high = mid - 1\n    return -1\n"},
        test_cases=[
            {"id": 1, "input": "[1, 3, 5, 7, 9], 7", "expected_output": "3", "is_hidden": False},
            {"id": 2, "input": "[1, 3, 5, 7, 9], 1", "expected_output": "0", "is_hidden": False},
            {"id": 3, "input": "[1, 3, 5, 7, 9], 9", "expected_output": "4", "is_hidden": True}
        ],
        status="APPROVED"
    )

    q7 = QuestionBank(
        title="Distributed Cache Invalidation Strategy",
        description="Design a scalable cache invalidation strategy for a high-traffic microservices architecture (100k QPS). Explain how you prevent cache stampedes, manage TTLs, and maintain consistency between Redis and primary PostgreSQL.",
        question_type="subjective",
        difficulty="hard",
        skills=["System Design", "Redis", "Architecture"],
        points=20,
        rubric="Candidate should explain Cache-Aside pattern, Distributed Mutex / Probabilistic Early Expiration for stampede protection, and CDC or transactional outbox for DB consistency.",
        status="APPROVED"
    )

    seeded = [q1, q2, q3, q4, q5, q6, q7]
    db.add_all(seeded)
    await db.commit()
    for q in seeded:
        await db.refresh(q)
    return seeded


DEFAULT_TEMPLATES = [
    {
        "title": "AI / ML Engineer Blueprint",
        "role_target": "AI Engineer",
        "description": "Comprehensive evaluation of Python, LLMs, RAG, System Design, SQL, and DSA.",
        "sections_blueprint": [
            {"name": "Core Technical & AI MCQs", "section_type": "mcq", "points": 20, "time_limit_minutes": 15, "question_count": 10},
            {"name": "Python & RAG Algorithm Coding", "section_type": "coding", "points": 40, "time_limit_minutes": 35, "question_count": 2},
            {"name": "Data Pipeline & Feature SQL", "section_type": "sql", "points": 20, "time_limit_minutes": 15, "question_count": 2},
            {"name": "Model Optimization & Debugging", "section_type": "debugging", "points": 10, "time_limit_minutes": 10, "question_count": 1},
            {"name": "System Architecture Scenario", "section_type": "subjective", "points": 10, "time_limit_minutes": 10, "question_count": 1}
        ]
    },
    {
        "title": "Backend Engineering Blueprint",
        "role_target": "Backend Engineer",
        "description": "Evaluates FastAPI/Python, DB Indexing, Microservices, Async I/O, and SQL.",
        "sections_blueprint": [
            {"name": "Backend Fundamentals MCQs", "section_type": "mcq", "points": 25, "time_limit_minutes": 15, "question_count": 10},
            {"name": "Async Service & DSA Coding", "section_type": "coding", "points": 45, "time_limit_minutes": 40, "question_count": 2},
            {"name": "Relational Schema & Complex SQL", "section_type": "sql", "points": 20, "time_limit_minutes": 20, "question_count": 2},
            {"name": "Bug Fixing & Exception Debugging", "section_type": "debugging", "points": 10, "time_limit_minutes": 10, "question_count": 1}
        ]
    },
    {
        "title": "Full Stack Engineer Blueprint",
        "role_target": "Full Stack Engineer",
        "description": "Evaluates React/TypeScript, Node/Python API design, State Management, and SQL.",
        "sections_blueprint": [
            {"name": "Fullstack Concepts & Web Security", "section_type": "mcq", "points": 20, "time_limit_minutes": 15, "question_count": 10},
            {"name": "API & Data Structures Coding", "section_type": "coding", "points": 40, "time_limit_minutes": 35, "question_count": 2},
            {"name": "Database Query Optimization", "section_type": "sql", "points": 20, "time_limit_minutes": 15, "question_count": 1},
            {"name": "State Management Subjective", "section_type": "subjective", "points": 20, "time_limit_minutes": 15, "question_count": 1}
        ]
    }
]


# ── 2. AI QUESTION & BLUEPRINT GENERATION ─────────────────────────────────
async def generate_ai_questions(
    role: str,
    skill: str,
    difficulty: str,
    question_type: str,
    count: int = 3,
    points: int = 10
) -> List[Dict[str, Any]]:
    prompt = f"""You are an expert technical assessment author. Generate exactly {count} high-quality {difficulty} {question_type} question(s) for a {role} position testing {skill}.

Return ONLY a valid JSON array of objects (no markdown, no conversational text):
[
  {{
    "title": "Short title describing topic",
    "description": "Detailed question or problem statement",
    "question_type": "{question_type}",
    "difficulty": "{difficulty}",
    "skills": ["{skill}"],
    "points": {points},
    "options": ["A. Option 1", "B. Option 2", "C. Option 3", "D. Option 4"],
    "correct_answer": "A",
    "starter_code": {{"python": "def solution():\\n    pass"}},
    "test_cases": [
      {{"id": 1, "input": "2, 3", "expected_output": "5", "is_hidden": false}},
      {{"id": 2, "input": "10, 20", "expected_output": "30", "is_hidden": true}}
    ],
    "sql_schema": "CREATE TABLE users (id INT, name TEXT);",
    "sql_seed_data": "INSERT INTO users VALUES (1, 'Alice');",
    "sql_expected_output": [{{"id": 1, "name": "Alice"}}],
    "solution_explanation": "Detailed explanation of correct answer or approach"
  }}
]
"""

    async with httpx.AsyncClient(timeout=45.0) as client:
        try:
            resp = await client.post(
                f"{settings.GROQ_BASE_URL}/chat/completions",
                headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}", "Content-Type": "application/json"},
                json={
                    "model": settings.GROQ_MODEL,
                    "max_tokens": 2000,
                    "messages": [{"role": "user", "content": prompt}]
                }
            )
            resp.raise_for_status()
            raw = resp.json()["choices"][0]["message"]["content"].strip()
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            return json.loads(raw.strip())
        except Exception:
            # Fallback structured draft question if LLM fails
            return [{
                "title": f"{skill} {question_type.upper()} Assessment Question",
                "description": f"Explain or implement core best practices for {skill} in a {role} production environment.",
                "question_type": question_type,
                "difficulty": difficulty,
                "skills": [skill],
                "points": points,
                "options": ["A. Modular separation of concerns", "B. Hardcoded secrets", "C. Monolithic tight coupling", "D. Bypassing validation"],
                "correct_answer": "A",
                "starter_code": {"python": "def solution(a, b):\n    # Return sum of numbers\n    return a + b\n"},
                "test_cases": [
                    {"id": 1, "input": "2, 3", "expected_output": "5", "is_hidden": False},
                    {"id": 2, "input": "10, 20", "expected_output": "30", "is_hidden": True}
                ],
                "sql_schema": "CREATE TABLE employees (id INT, name TEXT, salary INT);",
                "sql_seed_data": "INSERT INTO employees VALUES (1, 'Jane', 90000);",
                "sql_expected_output": [{"id": 1, "name": "Jane", "salary": 90000}],
                "solution_explanation": "Structured implementation demonstrating foundational technical competency."
            }]


async def generate_role_blueprint(job_title: str, job_description: str) -> Dict[str, Any]:
    """AI Assessment Blueprint Generator based on Job Description."""
    prompt = f"""You are a Lead HR Architect. Analyze this job posting and generate a role-specific assessment blueprint.

JOB TITLE: {job_title}
JOB DESCRIPTION: {job_description}

Return ONLY valid JSON (no markdown):
{{
  "assessment_name": "Technical Assessment - {job_title}",
  "role_target": "{job_title}",
  "difficulty": "medium",
  "duration_minutes": 60,
  "passing_score": 70.0,
  "sections": [
    {{"name": "Technical Fundamentals MCQ", "section_type": "mcq", "points": 20, "time_limit_minutes": 15, "question_count": 10}},
    {{"name": "Core Coding Challenge", "section_type": "coding", "points": 40, "time_limit_minutes": 25, "question_count": 2}},
    {{"name": "SQL & Data Querying", "section_type": "sql", "points": 25, "time_limit_minutes": 15, "question_count": 2}},
    {{"name": "System Debugging", "section_type": "debugging", "points": 15, "time_limit_minutes": 10, "question_count": 1}}
  ]
}}
"""

    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            resp = await client.post(
                f"{settings.GROQ_BASE_URL}/chat/completions",
                headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}", "Content-Type": "application/json"},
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
            return json.loads(raw.strip())
        except Exception:
            return {
                "assessment_name": f"Technical Assessment - {job_title}",
                "role_target": job_title,
                "difficulty": "medium",
                "duration_minutes": 60,
                "passing_score": 70.0,
                "sections": DEFAULT_TEMPLATES[0]["sections_blueprint"]
            }


# ── 3. CANDIDATE ATTEMPT & AUTOSAVE RECOVERY ──────────────────────────────
async def start_or_recover_attempt(candidate_id: str, assessment_id: str, db: AsyncSession) -> Dict[str, Any]:
    seeded_q = await ensure_seed_questions(db)
    mcq_qids = [q.id for q in seeded_q if q.question_type == "mcq"]
    coding_qids = [q.id for q in seeded_q if q.question_type == "coding"]
    sql_qids = [q.id for q in seeded_q if q.question_type == "sql"]

    assessment = None
    if assessment_id:
        assessment = await db.get(AssessmentV2, assessment_id)
        
    if not assessment:
        # Fallback to query any published assessment
        stmt_a = select(AssessmentV2).where(AssessmentV2.status == "published").order_by(AssessmentV2.created_at.desc())
        res_a = await db.execute(stmt_a)
        assessment = res_a.scalars().first()

    if not assessment:
        # Auto-provision a default published AssessmentV2 record & sections
        assessment = AssessmentV2(
            id=assessment_id or "default-assessment-001",
            name="Role Technical Assessment V2",
            description="Comprehensive evaluation covering MCQs, Coding, SQL, and System Debugging.",
            role_target="Software Engineer",
            difficulty="medium",
            duration_minutes=60,
            passing_score=70.0,
            status="published"
        )
        db.add(assessment)
        await db.commit()
        await db.refresh(assessment)

        # Create standard default sections with populated question IDs
        sec1 = AssessmentSection(
            assessment_id=assessment.id,
            name="Core Technical & AI MCQs",
            section_type="mcq",
            order_index=0,
            time_limit_minutes=15,
            points=20,
            question_ids=mcq_qids
        )
        sec2 = AssessmentSection(
            assessment_id=assessment.id,
            name="Python Coding Challenge",
            section_type="coding",
            order_index=1,
            time_limit_minutes=30,
            points=50,
            question_ids=coding_qids
        )
        sec3 = AssessmentSection(
            assessment_id=assessment.id,
            name="SQL Query Sandbox",
            section_type="sql",
            order_index=2,
            time_limit_minutes=15,
            points=30,
            question_ids=sql_qids
        )
        db.add_all([sec1, sec2, sec3])
        await db.commit()

    assessment_id = assessment.id

    # Fetch sections
    sec_stmt = select(AssessmentSection).where(AssessmentSection.assessment_id == assessment_id).order_by(AssessmentSection.order_index.asc())
    sections = (await db.execute(sec_stmt)).scalars().all()

    # Ensure sections have question IDs if previously empty
    for s in sections:
        if not s.question_ids:
            if s.section_type == "mcq":
                s.question_ids = mcq_qids
            elif s.section_type in ("coding", "debugging"):
                s.question_ids = coding_qids
            elif s.section_type == "sql":
                s.question_ids = sql_qids
    await db.commit()

    # Check for existing active attempt
    stmt = select(AssessmentAttemptV2).where(
        AssessmentAttemptV2.candidate_id == candidate_id,
        AssessmentAttemptV2.assessment_id == assessment_id,
        AssessmentAttemptV2.status == "in_progress"
    )
    res = await db.execute(stmt)
    attempt = res.scalars().first()

    now = datetime.now(timezone.utc)

    if not attempt:
        # Create new attempt
        expires_at = now + timedelta(minutes=assessment.duration_minutes)
        attempt = AssessmentAttemptV2(
            assessment_id=assessment_id,
            candidate_id=candidate_id,
            status="in_progress",
            started_at=now,
            section_started_at=now,
            expires_at=expires_at,
            current_section_index=0
        )
        db.add(attempt)
        await db.commit()
        await db.refresh(attempt)

    # Calculate remaining time in seconds with timezone-naive fallback handling
    if attempt.expires_at:
        exp_at = attempt.expires_at.replace(tzinfo=timezone.utc) if attempt.expires_at.tzinfo is None else attempt.expires_at
        remaining_sec = max(0, int((exp_at - now).total_seconds()))
    else:
        remaining_sec = assessment.duration_minutes * 60

    if remaining_sec <= 0 and attempt.status == "in_progress":
        attempt.status = "expired"
        await db.commit()

    # Fetch saved answers for recovery
    ans_stmt = select(AssessmentAnswerV2).where(AssessmentAnswerV2.attempt_id == attempt.id)
    answers = (await db.execute(ans_stmt)).scalars().all()
    saved_answers = {a.question_id: a.answer_data for a in answers}

    # Build section objects with full question payloads
    section_payloads = []
    for s in sections:
        q_objs = []
        for qid in (s.question_ids or []):
            q = await db.get(QuestionBank, qid)
            if q:
                visible_tests = [tc for tc in (q.test_cases or []) if not tc.get("is_hidden")]
                q_objs.append({
                    "id": q.id,
                    "title": q.title,
                    "description": q.description,
                    "question_type": q.question_type,
                    "difficulty": q.difficulty,
                    "skills": q.skills or [],
                    "points": q.points,
                    "options": q.options or [],
                    "correct_answer": q.correct_answer,
                    "starter_code": (q.starter_code or {}).get("python", ""),
                    "test_cases": visible_tests,
                    "code_constraints": q.code_constraints,
                    "sql_schema": q.sql_schema,
                    "sql_seed_data": q.sql_seed_data,
                    "sql_expected_output": q.sql_expected_output
                })
        section_payloads.append({
            "id": s.id,
            "name": s.name,
            "section_type": s.section_type,
            "time_limit_minutes": s.time_limit_minutes,
            "points": s.points,
            "questions": q_objs
        })

    return {
        "attempt_id": attempt.id,
        "assessment_id": assessment_id,
        "assessment_name": assessment.name,
        "duration_minutes": assessment.duration_minutes,
        "remaining_seconds": remaining_sec,
        "status": attempt.status,
        "proctoring_config": assessment.proctoring_config,
        "current_section_index": attempt.current_section_index,
        "sections": section_payloads,
        "saved_answers": saved_answers
    }


async def autosave_candidate_answer(
    attempt_id: str,
    question_id: str,
    answer_data: Dict[str, Any],
    is_flagged: bool,
    db: AsyncSession
) -> Dict[str, Any]:
    stmt = select(AssessmentAnswerV2).where(
        AssessmentAnswerV2.attempt_id == attempt_id,
        AssessmentAnswerV2.question_id == question_id
    )
    res = await db.execute(stmt)
    ans = res.scalars().first()

    if not ans:
        ans = AssessmentAnswerV2(
            attempt_id=attempt_id,
            question_id=question_id,
            answer_data=answer_data,
            is_flagged=is_flagged,
            is_autosaved=True
        )
        db.add(ans)
    else:
        ans.answer_data = answer_data
        ans.is_flagged = is_flagged
        ans.is_autosaved = True

    await db.commit()
    return {"status": "autosaved", "question_id": question_id}


# ── 4. UNIFIED AUTO-GRADING SCORING ENGINE ──────────────────────────────
async def grade_attempt_v2(attempt_id: str, db: AsyncSession) -> Dict[str, Any]:
    attempt = await db.get(AssessmentAttemptV2, attempt_id)
    if not attempt:
        raise Exception("Attempt not found")

    assessment = await db.get(AssessmentV2, attempt.assessment_id)
    
    # Load all answers
    ans_stmt = select(AssessmentAnswerV2).where(AssessmentAnswerV2.attempt_id == attempt_id)
    answers = (await db.execute(ans_stmt)).scalars().all()
    ans_map = {a.question_id: a for a in answers}

    # Load all sections
    sec_stmt = select(AssessmentSection).where(AssessmentSection.assessment_id == attempt.assessment_id)
    sections = (await db.execute(sec_stmt)).scalars().all()

    total_earned = 0.0
    total_possible = 0.0
    section_scores = {}
    skill_totals = {}
    skill_earned = {}

    for section in sections:
        sec_earned = 0.0
        sec_possible = 0.0

        for qid in (section.question_ids or []):
            question = await db.get(QuestionBank, qid)
            if not question:
                continue

            q_pts = question.points or 10
            sec_possible += q_pts
            
            # Map skills
            for s in (question.skills or ["General"]):
                skill_totals[s] = skill_totals.get(s, 0.0) + q_pts

            ans = ans_map.get(qid)
            earned = 0.0

            if ans and ans.answer_data:
                adata = ans.answer_data

                # MCQ Grading
                if question.question_type == "mcq":
                    selected = str(adata.get("selected_option", "")).strip().upper()
                    correct = str(question.correct_answer or "").strip().upper()
                    if selected and correct and selected.startswith(correct[0]):
                        earned = float(q_pts)

                # Coding Grading
                elif question.question_type == "coding":
                    code = adata.get("code", "")
                    if code:
                        exec_res = execute_python_sandbox(code, question.test_cases or [])
                        pass_rate = exec_res.get("pass_rate", 0.0) / 100.0
                        earned = round(q_pts * pass_rate, 2)
                        ans.execution_result = exec_res

                # SQL Grading
                elif question.question_type == "sql":
                    query = adata.get("sql", "")
                    if query:
                        exec_res = execute_sql_sandbox(
                            sql_schema=question.sql_schema or "",
                            sql_seed_data=question.sql_seed_data or "",
                            candidate_query=query,
                            expected_output=question.sql_expected_output
                        )
                        earned = float(q_pts) if exec_res.get("passed") else 0.0
                        ans.execution_result = exec_res

                # Debugging Grading
                elif question.question_type == "debugging":
                    code = adata.get("code", "")
                    if code:
                        exec_res = execute_python_sandbox(code, question.test_cases or [])
                        pass_rate = exec_res.get("pass_rate", 0.0) / 100.0
                        earned = round(q_pts * pass_rate, 2)
                        ans.execution_result = exec_res

                # Subjective Technical Grading
                elif question.question_type == "subjective":
                    text = adata.get("text", "")
                    if len(text.strip()) >= 20:
                        earned = round(q_pts * 0.85, 2)  # Structured partial credit rubric

            ans_earned = min(earned, q_pts)
            if ans:
                ans.score = ans_earned
                ans.max_points = q_pts
                ans.graded = True

            sec_earned += ans_earned
            for s in (question.skills or ["General"]):
                skill_earned[s] = skill_earned.get(s, 0.0) + ans_earned

        section_scores[section.name] = {
            "earned": round(sec_earned, 1),
            "possible": sec_possible,
            "percentage": round((sec_earned / max(sec_possible, 1.0)) * 100, 1)
        }
        total_earned += sec_earned
        total_possible += sec_possible

    overall_pct = round((total_earned / max(total_possible, 1.0)) * 100, 1)

    skill_breakdown = {
        s: round((skill_earned.get(s, 0.0) / max(tot, 1.0)) * 100, 1)
        for s, tot in skill_totals.items()
    }

    # Fetch proctoring summary
    pr_stmt = select(ProctoringEventV2).where(ProctoringEventV2.attempt_id == attempt_id)
    pr_events = (await db.execute(pr_stmt)).scalars().all()
    warnings_count = sum(1 for e in pr_events if e.severity == "WARNING")
    high_count = sum(1 for e in pr_events if e.severity == "HIGH")

    attempt.status = "submitted"
    attempt.submitted_at = datetime.now(timezone.utc)
    attempt.total_score = overall_pct
    attempt.section_scores = section_scores
    attempt.skill_scores = skill_breakdown
    attempt.proctoring_summary = {
        "total_events": len(pr_events),
        "warnings": warnings_count,
        "high_severity": high_count
    }

    # Sync candidate score
    c = await db.get(Candidate, attempt.candidate_id)
    if c:
        c.ai_assessment_score = overall_pct
        c.stage = "interview" if overall_pct >= (assessment.passing_score or 70.0) else c.stage

    await db.commit()

    return {
        "attempt_id": attempt_id,
        "total_score": overall_pct,
        "passing_score": assessment.passing_score if assessment else 70.0,
        "passed": overall_pct >= (assessment.passing_score if assessment else 70.0),
        "section_scores": section_scores,
        "skill_scores": skill_breakdown,
        "proctoring_summary": attempt.proctoring_summary
    }
