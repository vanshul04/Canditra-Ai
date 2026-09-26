"""Employee management routes."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import date
from app.core.dependencies import get_db, get_current_user
from app.models.employee import Employee, EmployeeStatus

router = APIRouter()


class EmployeeCreate(BaseModel):
    full_name: str
    email: EmailStr
    department: str
    role: str
    level: Optional[str] = None
    join_date: date
    base_salary: float
    equity_percent: float = 0.0
    skills: List[str] = []
    manager_id: Optional[str] = None


class EmployeeUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    role: Optional[str] = None
    department: Optional[str] = None
    status: Optional[EmployeeStatus] = None
    base_salary: Optional[float] = None
    equity_percent: Optional[float] = None
    skills: Optional[List[str]] = None
    performance_score: Optional[float] = None
    attrition_risk: Optional[str] = None
    notes: Optional[str] = None


class EmployeeOut(BaseModel):
    id: str
    employee_number: str
    full_name: str
    email: str
    department: str
    role: str
    level: Optional[str]
    status: EmployeeStatus
    join_date: date
    base_salary: float
    equity_percent: float
    performance_score: Optional[float]
    skills: List[str]
    attrition_risk: Optional[str]

    class Config:
        from_attributes = True


@router.post("/", response_model=EmployeeOut, status_code=201)
async def create_employee(
    data: EmployeeCreate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    count = (await db.scalar(select(func.count()).select_from(Employee))) or 0
    emp_num = f"EMP{str(count + 1).zfill(5)}"
    emp = Employee(
        employee_number=emp_num,
        full_name=data.full_name,
        email=data.email,
        department=data.department,
        role=data.role,
        level=data.level,
        join_date=data.join_date,
        base_salary=data.base_salary,
        equity_percent=data.equity_percent,
        skills=data.skills,
        manager_id=data.manager_id,
    )
    db.add(emp)
    await db.commit()
    await db.refresh(emp)
    return emp


@router.get("/")
async def list_employees(
    page: int = 1,
    size: int = 20,
    department: Optional[str] = None,
    status: Optional[EmployeeStatus] = None,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    q = select(Employee)
    if department:
        q = q.where(Employee.department == department)
    if status:
        q = q.where(Employee.status == status)
    total = (await db.scalar(select(func.count()).select_from(q.subquery()))) or 0
    items = (await db.execute(q.offset((page - 1) * size).limit(size))).scalars().all()
    return {"items": items, "total": total, "page": page, "size": size, "pages": -(-total // size) if total else 0}


@router.get("/{employee_id}", response_model=EmployeeOut)
async def get_employee(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    emp = await db.get(Employee, employee_id)
    if not emp:
        raise HTTPException(404, "Employee not found")
    return emp


@router.patch("/{employee_id}", response_model=EmployeeOut)
async def update_employee(
    employee_id: str,
    data: EmployeeUpdate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    emp = await db.get(Employee, employee_id)
    if not emp:
        raise HTTPException(404, "Employee not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(emp, k, v)
    await db.commit()
    await db.refresh(emp)
    return emp


@router.delete("/{employee_id}", status_code=204)
async def delete_employee(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    emp = await db.get(Employee, employee_id)
    if not emp:
        raise HTTPException(404, "Employee not found")
    await db.delete(emp)
    await db.commit()
