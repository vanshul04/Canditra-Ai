"""
HireOS – Database Seed Script
Run: python seed.py
Creates sample users, jobs, candidates, and employees for development/demo.
"""
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(__file__))

from sqlalchemy import or_
from app.db.session import SessionLocal, _sync_engine, Base
from app.core.security import hash_password
from datetime import date

# Import all models so they register on Base.metadata
from app.models.user_v2 import User, UserRole
from app.models.job import Job, JobStatus
from app.models.candidate import Candidate, CandidateStage
from app.models.interview import Interview
from app.models.assessment import Assessment, AssessmentSubmission
from app.models.employee import Employee, EmployeeStatus
from app.models.payroll import PayrollRecord


def seed():
    # Create all tables
    Base.metadata.create_all(bind=_sync_engine, checkfirst=True)

    db = SessionLocal()
    print("Seeding Canditra database...")

    # ─── Users ────────────────────────────────────────────────────────────────
    users_data = [
        {"email": "admin@canditra.ai", "password": "Admin@123", "full_name": "Platform Admin", "role": UserRole.admin},
        {"email": "recruiter@canditra.ai", "password": "Rec@12345", "full_name": "John Smith", "role": UserRole.recruiter},
        {"email": "admin@hireos.ai", "password": "Admin@123", "full_name": "Platform Admin (Legacy)", "role": UserRole.admin},
        {"email": "recruiter@hireos.ai", "password": "Rec@12345", "full_name": "John Smith (Legacy)", "role": UserRole.recruiter},
    ]
    created_users = []
    for u in users_data:
        existing = db.query(User).filter(User.email == u["email"]).first()
        if not existing:
            user = User(
                email=u["email"],
                hashed_password=hash_password(u["password"]),
                full_name=u["full_name"],
                role=u["role"],
            )
            db.add(user)
            db.flush()
            created_users.append(user)
            print(f"  User created: {u['email']} / {u['password']}")
        else:
            created_users.append(existing)
    db.commit()

    # ─── Jobs ─────────────────────────────────────────────────────────────────
    jobs_data = [
        {
            "title": "Senior Frontend Engineer",
            "department": "Engineering",
            "description": "Build world-class React applications at scale.",
            "requirements": "5+ years React, TypeScript, GraphQL.",
            "location": "Remote",
            "salary_min": 120000,
            "salary_max": 180000,
            "required_skills": ["React", "TypeScript", "GraphQL"],
        },
        {
            "title": "ML Engineer",
            "department": "Engineering",
            "description": "Build and deploy machine learning models in production.",
            "requirements": "3+ years Python, PyTorch/TensorFlow, MLOps.",
            "location": "San Francisco, CA",
            "salary_min": 140000,
            "salary_max": 200000,
            "required_skills": ["Python", "PyTorch", "MLOps"],
        },
        {
            "title": "Product Designer",
            "department": "Design",
            "description": "Design beautiful, user-centric digital products.",
            "requirements": "4+ years Figma, UX research, design systems.",
            "location": "New York, NY",
            "salary_min": 100000,
            "salary_max": 150000,
            "required_skills": ["Figma", "UX Research"],
        },
    ]
    created_jobs = []
    for j in jobs_data:
        existing = db.query(Job).filter(Job.title == j["title"]).first()
        if not existing:
            job = Job(**j, status=JobStatus.open)
            db.add(job)
            db.flush()
            created_jobs.append(job)
            print(f"  Job: {j['title']}")
        else:
            created_jobs.append(existing)
    db.commit()

    # ─── Candidates ───────────────────────────────────────────────────────────
    candidates_data = [
        {"full_name": "Arjun Mehta",   "email": "arjun@example.com",  "stage": CandidateStage.offer,      "years_of_experience": 7},
        {"full_name": "Priya Sharma",  "email": "priya@example.com",  "stage": CandidateStage.interview,  "years_of_experience": 5},
        {"full_name": "James Okafor",  "email": "james@example.com",  "stage": CandidateStage.screening,  "years_of_experience": 4},
        {"full_name": "Sofia Reyes",   "email": "sofia@example.com",  "stage": CandidateStage.applied,    "years_of_experience": 2},
    ]
    for i, c in enumerate(candidates_data):
        existing = db.query(Candidate).filter(Candidate.email == c["email"]).first()
        if not existing:
            job = created_jobs[i % len(created_jobs)]
            candidate = Candidate(job_id=job.id, phone="+1-555-0000", skills=["Python", "React"], **c)
            db.add(candidate)
            print(f"  Candidate: {c['full_name']}")
    db.commit()

    # ─── Employees ────────────────────────────────────────────────────────────
    employees_data = [
        {"full_name": "Rahul Gupta",   "email": "rahul@canditra.ai",  "department": "Engineering", "role": "Lead Engineer",  "base_salary": 162000, "employee_number": "EMP00001"},
        {"full_name": "Aisha Johnson", "email": "aisha@canditra.ai",  "department": "Design",      "role": "Senior Designer","base_salary": 118000, "employee_number": "EMP00002"},
        {"full_name": "Marco Rossi",   "email": "marco@canditra.ai",  "department": "Sales",       "role": "Sales Director", "base_salary": 145000, "employee_number": "EMP00003"},
    ]
    for e in employees_data:
        existing = db.query(Employee).filter(or_(Employee.email == e["email"], Employee.employee_number == e["employee_number"])).first()
        if not existing:
            emp = Employee(**e, status=EmployeeStatus.active, join_date=date(2021, 1, 15), performance_score=88.0, skills=["Leadership"])
            db.add(emp)
            print(f"  Employee: {e['full_name']}")
    db.commit()
    db.close()

    print("\nSeed complete!")
    print("\nLogin Credentials:")
    print("  Admin:     admin@canditra.ai     / Admin@123")
    print("  Recruiter: recruiter@canditra.ai / Rec@12345")
    print("  (Legacy) Admin: admin@hireos.ai / Admin@123")
    print("\nAPI Docs: http://localhost:8000/docs")


if __name__ == "__main__":
    seed()
