import sys, os, uuid
sys.path.insert(0, os.path.dirname(__file__))
from app.db.session import SessionLocal
from app.models.job import Job, JobStatus, JobType

db = SessionLocal()
job = Job(
    id=str(uuid.uuid4()),
    title="Staff Cloud Engineer",
    department="Engineering",
    location="Remote",
    job_type=JobType.full_time,
    status=JobStatus.open,
    description="Design and manage our cloud infrastructure in AWS.",
    requirements="7+ years AWS, Terraform, Kubernetes.",
    salary_min=160000,
    salary_max=220000,
    is_remote=True,
    required_skills=["AWS", "Terraform", "Kubernetes"]
)
db.add(job)
db.commit()
db.close()
print("Job post added successfully.")
