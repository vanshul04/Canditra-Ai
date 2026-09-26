"""Job posting routes."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional
from app.core.dependencies import get_db, get_current_user
from app.models.job import Job, JobStatus
from app.schemas.job import JobCreate, JobUpdate, JobOut
from app.schemas.common import PaginatedResponse

router = APIRouter()

@router.post("/", response_model=JobOut, status_code=201)
async def create_job(data: JobCreate, db: AsyncSession = Depends(get_db),
                     _: dict = Depends(get_current_user)):
    job = Job(**data.model_dump())
    db.add(job)
    await db.commit()
    await db.refresh(job)
    return job

@router.get("/", response_model=PaginatedResponse[JobOut])
async def list_jobs(page: int = 1, size: int = 20,
                    status: Optional[JobStatus] = None,
                    department: Optional[str] = None,
                    db: AsyncSession = Depends(get_db),
                    _: dict = Depends(get_current_user)):
    q = select(Job)
    if status:
        q = q.where(Job.status == status)
    if department:
        q = q.where(Job.department == department)
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    items = (await db.execute(q.offset((page-1)*size).limit(size))).scalars().all()
    return PaginatedResponse(items=items, total=total or 0, page=page, size=size, pages=-(-( total or 1)//size))

@router.get("/{job_id}", response_model=JobOut)
async def get_job(job_id: str, db: AsyncSession = Depends(get_db),
                  _: dict = Depends(get_current_user)):
    job = await db.get(Job, job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    return job

@router.patch("/{job_id}", response_model=JobOut)
async def update_job(job_id: str, data: JobUpdate, db: AsyncSession = Depends(get_db),
                     _: dict = Depends(get_current_user)):
    job = await db.get(Job, job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(job, k, v)
    await db.commit()
    await db.refresh(job)
    return job

@router.delete("/{job_id}", status_code=204)
async def delete_job(job_id: str, db: AsyncSession = Depends(get_db),
                     _: dict = Depends(get_current_user)):
    job = await db.get(Job, job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    await db.delete(job)
    await db.commit()
