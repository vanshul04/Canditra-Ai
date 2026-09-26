from pydantic_settings import BaseSettings
from typing import List



class Settings(BaseSettings):
    APP_VERSION: str = "0.1.0"
    APP_NAME: str = "Canditra"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    SECRET_KEY: str = "CHANGE_ME_IN_PRODUCTION_USE_RANDOM_256BIT_KEY"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    PORTAL_URL: str = "https://canditra.vercel.app/portal/login"

    # Default uses SQLite for easy local development (no Postgres needed).
    # In production, override with DATABASE_URL in .env (e.g. Postgres).
    DATABASE_URL: str = "sqlite+aiosqlite:///./hireos.db"
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20

    # ── Groq (Free AI API) ─────────────────────────────────────────────────
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "groq/compound"   # active model on Groq
    GROQ_MAX_TOKENS: int = 2000
    GROQ_BASE_URL: str = "https://api.groq.com/openai/v1"

    # Optional secondary provider for Candidate Twin enrichment.
    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = "claude-sonnet-4-20250514"

    # ── LiveKit & Gemini Live API Settings ─────────────────────────────────
    LIVEKIT_URL: str = "wss://canditra-livekit.livekit.cloud"
    LIVEKIT_API_KEY: str = "devkey"
    LIVEKIT_API_SECRET: str = "secretsecretsecretsecretsecretsecret"
    GEMINI_API_KEY: str = ""
    GEMINI_LIVE_MODEL: str = "gemini-2.0-flash-exp"

    ALLOWED_ORIGINS: List[str] = [
        "*",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost",
        "http://127.0.0.1",
        "https://canditra.ai",
        "https://canditra.vercel.app",
    ]

    AWS_ACCESS_KEY_ID: str = ""
    AWS_SECRET_ACCESS_KEY: str = ""
    AWS_REGION: str = "us-east-1"
    S3_BUCKET_RESUMES: str = "canditra-resumes"

    SMTP_HOST: str = "smtp.sendgrid.net"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    EMAIL_FROM: str = "noreply@canditra.ai"

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
