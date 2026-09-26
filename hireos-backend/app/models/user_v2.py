from enum import Enum

from sqlalchemy import Boolean, Column, Enum as SQLEnum, Integer, String

from app.db.session import Base


class UserRole(str, Enum):
    admin = "admin"
    recruiter = "recruiter"
    candidate = "candidate"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String, nullable=True)
    hashed_password = Column(String, nullable=False)
    role = Column(SQLEnum(UserRole), nullable=False, default=UserRole.recruiter)
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
