"""Payroll processing routes."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.core.dependencies import get_db, get_current_user
from app.models.payroll import PayrollRecord, PayrollStatus
from app.models.employee import Employee, EmployeeStatus

router = APIRouter()

TAX_RATE = 0.30   # simplified flat rate


class PayrollCreate(BaseModel):
    employee_id: str
    period_year: int
    period_month: int
    bonus: float = 0.0
    overtime: float = 0.0
    deductions: float = 0.0
    payment_method: str = "bank_transfer"


class PayrollUpdate(BaseModel):
    bonus: Optional[float] = None
    overtime: Optional[float] = None
    deductions: Optional[float] = None
    payment_method: Optional[str] = None
    status: Optional[PayrollStatus] = None


class BulkPayrollRequest(BaseModel):
    period_year: int
    period_month: int
    department: Optional[str] = None


@router.post("/process", status_code=201)
async def process_payroll(
    data: PayrollCreate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    emp = await db.get(Employee, data.employee_id)
    if not emp:
        raise HTTPException(404, "Employee not found")

    monthly_base = round(emp.base_salary / 12, 2)
    gross = monthly_base + data.bonus + data.overtime
    taxable = max(gross - data.deductions, 0)
    tax = round(taxable * TAX_RATE, 2)
    net = round(taxable - tax, 2)

    record = PayrollRecord(
        employee_id=data.employee_id,
        period_year=data.period_year,
        period_month=data.period_month,
        base_salary=monthly_base,
        bonus=data.bonus,
        overtime=data.overtime,
        deductions=data.deductions,
        tax_amount=tax,
        net_pay=net,
        payment_method=data.payment_method,
        status=PayrollStatus.pending,
        breakdown={
            "monthly_base": monthly_base,
            "bonus": data.bonus,
            "overtime": data.overtime,
            "gross": gross,
            "deductions": data.deductions,
            "taxable": taxable,
            "tax_rate": TAX_RATE,
            "tax": tax,
            "net": net,
        },
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    return record


@router.post("/process-bulk")
async def process_bulk_payroll(
    data: BulkPayrollRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    q = select(Employee).where(
        Employee.status.in_([EmployeeStatus.active, EmployeeStatus.remote])
    )
    if data.department:
        q = q.where(Employee.department == data.department)

    employees = (await db.execute(q)).scalars().all()
    if not employees:
        return {"processed": 0, "period": f"{data.period_year}-{data.period_month:02d}"}

    records = []
    for emp in employees:
        monthly = round(emp.base_salary / 12, 2)
        tax = round(monthly * TAX_RATE, 2)
        records.append(PayrollRecord(
            employee_id=emp.id,
            period_year=data.period_year,
            period_month=data.period_month,
            base_salary=monthly,
            bonus=0.0,
            overtime=0.0,
            deductions=0.0,
            tax_amount=tax,
            net_pay=round(monthly - tax, 2),
            status=PayrollStatus.pending,
            breakdown={"monthly_base": monthly, "tax_rate": TAX_RATE},
        ))

    db.add_all(records)
    await db.commit()
    return {
        "processed": len(records),
        "period": f"{data.period_year}-{data.period_month:02d}",
        "total_net": round(sum(r.net_pay for r in records), 2),
    }


@router.get("/")
async def list_payroll(
    period_year: Optional[int] = None,
    period_month: Optional[int] = None,
    employee_id: Optional[str] = None,
    status: Optional[PayrollStatus] = None,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    q = select(PayrollRecord, Employee.full_name).join(Employee, PayrollRecord.employee_id == Employee.id)
    if period_year:
        q = q.where(PayrollRecord.period_year == period_year)
    if period_month:
        q = q.where(PayrollRecord.period_month == period_month)
    if employee_id:
        q = q.where(PayrollRecord.employee_id == employee_id)
    if status:
        q = q.where(PayrollRecord.status == status)
    
    results = (await db.execute(q)).all()
    
    # Flatten the result to include full_name in the record object/dict
    items = []
    for record, full_name in results:
        # We can't easily add attributes to SQLAlchemy objects, so we'll convert to dict
        data = {c.name: getattr(record, c.name) for c in record.__table__.columns}
        data["employee_name"] = full_name
        # Convert enum to string for JSON serialization
        data["status"] = data["status"].value
        items.append(data)
    return items


@router.get("/{record_id}")
async def get_payroll_record(
    record_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    r = await db.get(PayrollRecord, record_id)
    if not r:
        raise HTTPException(404, "Payroll record not found")
    return r


@router.patch("/{record_id}")
async def update_payroll_record(
    record_id: str,
    data: PayrollUpdate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    r = await db.get(PayrollRecord, record_id)
    if not r:
        raise HTTPException(404, "Payroll record not found")
    
    if r.status == PayrollStatus.paid and (data.bonus is not None or data.overtime is not None or data.deductions is not None):
        raise HTTPException(400, "Cannot change financial details of a paid record")

    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(r, k, v)
    
    # Recalculate
    gross = r.base_salary + r.bonus + r.overtime
    taxable = max(gross - r.deductions, 0)
    r.tax_amount = round(taxable * TAX_RATE, 2)
    r.net_pay = round(taxable - r.tax_amount, 2)
    
    r.breakdown = {
        "monthly_base": r.base_salary,
        "bonus": r.bonus,
        "overtime": r.overtime,
        "gross": gross,
        "deductions": r.deductions,
        "taxable": taxable,
        "tax_rate": TAX_RATE,
        "tax": r.tax_amount,
        "net": r.net_pay,
    }
    
    await db.commit()
    await db.refresh(r)
    return r


@router.patch("/{record_id}/mark-paid")
async def mark_paid(
    record_id: str,
    transaction_id: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    r = await db.get(PayrollRecord, record_id)
    if not r:
        raise HTTPException(404, "Payroll record not found")
    r.status = PayrollStatus.paid
    r.transaction_id = transaction_id
    r.processed_at = datetime.utcnow()
    await db.commit()
    await db.refresh(r)
    return r


@router.delete("/{record_id}")
async def delete_payroll_record(
    record_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    r = await db.get(PayrollRecord, record_id)
    if not r:
        raise HTTPException(404, "Payroll record not found")
    if r.status == PayrollStatus.paid:
        raise HTTPException(400, "Cannot delete a paid payroll record")
    
    await db.delete(r)
    await db.commit()
    return {"message": "Deleted successfully"}
