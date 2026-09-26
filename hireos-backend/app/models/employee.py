"""Employee model."""
from sqlalchemy import Column, String, Float, Date, DateTime, Enum
from sqlalchemy.types import JSON
from sqlalchemy.sql import func
from enum import Enum as PyEnum
import uuid
from app.db.session import Base


class EmployeeStatus(PyEnum):
    active = "active"
    inactive = "inactive"
    terminated = "terminated"
    remote = "remote"
    on_leave = "on_leave"


class Employee(Base):
    __tablename__ = "employees"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    employee_number = Column(String, unique=True, nullable=False)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    department = Column(String, nullable=False)
    role = Column(String, nullable=False)
    level = Column(String)
    status = Column(Enum(EmployeeStatus), default=EmployeeStatus.active)
    join_date = Column(Date, nullable=False)
    base_salary = Column(Float, nullable=False)
    equity_percent = Column(Float, default=0.0)
    skills = Column(JSON, default=list)
    manager_id = Column(String(36))
    performance_score = Column(Float)
    attrition_risk = Column(String, default="low")  # low / medium / high
    notes = Column(String)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
