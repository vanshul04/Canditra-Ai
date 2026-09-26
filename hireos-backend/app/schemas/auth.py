from pydantic import BaseModel, EmailStr
from typing import Optional, Union, Any
from app.models.user_v2 import UserRole


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str
    password: str
    role: UserRole = UserRole.recruiter


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user_id: str
    role: str


class UserOut(BaseModel):
    id: Union[str, int]
    email: str
    full_name: str
    role: UserRole
    is_active: bool

    class Config:
        from_attributes = True
