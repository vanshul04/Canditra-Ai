"""Payroll model."""
from sqlalchemy import Column, String, Float, Integer, DateTime, Enum, ForeignKey
from sqlalchemy.types import JSON
from sqlalchemy.sql import func
from enum import Enum as PyEnum
import uuid
from app.db.session import Base


class PayrollStatus(PyEnum):
    pending = "pending"
    paid = "paid"
    failed = "failed"
    cancelled = "cancelled"


class PayrollRecord(Base):
    __tablename__ = "payroll_records"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    employee_id = Column(String(36), ForeignKey("employees.id"), nullable=False)
    period_year = Column(Integer, nullable=False)
    period_month = Column(Integer, nullable=False)
    base_salary = Column(Float, nullable=False)
    bonus = Column(Float, default=0.0)
    overtime = Column(Float, default=0.0)
    deductions = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    net_pay = Column(Float, nullable=False)
    payment_method = Column(String, default="bank_transfer")
    status = Column(Enum(PayrollStatus), default=PayrollStatus.pending)
    transaction_id = Column(String)
    breakdown = Column(JSON, default=dict)
    processed_at = Column(DateTime)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
