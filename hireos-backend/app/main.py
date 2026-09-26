"""
Canditra – FastAPI Application Entry Point
"""
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.staticfiles import StaticFiles
import time
import logging
import os

from app.core.config import settings
from app.db.session import init_db
from app.api.routes.auth import router as auth_router
from app.api.routes.jobs import router as jobs_router
from app.api.routes.candidates import router as candidates_router
from app.api.routes.interviews import router as interviews_router
from app.api.routes.assessments import router as assessments_router
from app.api.routes.employees import router as employees_router
from app.api.routes.payroll import router as payroll_router
from app.api.routes.reports import router as reports_router
from app.api.routes.agents import router as agents_router
from app.api.routes.portal import router as portal_router
from app.api.routes.candidate_twin import router as candidate_twin_router
from app.api.routes.copilot import router as copilot_router
from app.api.routes.workflows import router as workflows_router
from app.api.routes.github import router as github_router
from app.api.routes.comparison import router as comparison_router
from app.api.routes.code_execution import router as code_execution_router
from app.api.routes.realtime_interview import router as realtime_interview_router
from app.api.routes.assessments_v2 import router as assessments_v2_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("canditra")

app = FastAPI(
    title="Canditra API",
    description="""
## Canditra — AI-Powered HR Platform API

Full lifecycle HR automation with 4 specialized AI agents:
- **Recruitment Agent** — Resume screening & candidate scoring
- **Interview Agent** — Question generation & answer evaluation
- **Assessment Agent** — Skill test generation & auto-grading
- **Hiring Decision Agent** — Final hire/no-hire recommendation

### Auth: POST /api/v1/auth/login → Bearer token
    """,
    version=settings.APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
)

os.makedirs("uploads/resumes", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.time()
    response = await call_next(request)
    ms = round((time.time() - start) * 1000, 1)
    logger.info(f"{request.method} {request.url.path} → {response.status_code} ({ms}ms)")
    return response

@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    errors = [{"field": ".".join(str(x) for x in e["loc"]), "msg": e["msg"]} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": "Validation error", "errors": errors})

@app.exception_handler(Exception)
async def global_handler(request: Request, exc: Exception):
    logger.error(f"Error on {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})

@app.on_event("startup")
async def startup():
    logger.info("Canditra API starting...")
    await init_db()
    logger.info("Database initialized")

PREFIX = "/api/v1"
app.include_router(auth_router,        prefix=f"{PREFIX}/auth",        tags=["Auth"])
app.include_router(jobs_router,        prefix=f"{PREFIX}/jobs",        tags=["Jobs"])
app.include_router(candidates_router,  prefix=f"{PREFIX}/candidates",  tags=["Candidates"])
app.include_router(candidate_twin_router, prefix=f"{PREFIX}/candidates", tags=["Candidate Intelligence"])
app.include_router(interviews_router,  prefix=f"{PREFIX}/interviews",  tags=["Interviews"])
app.include_router(assessments_router, prefix=f"{PREFIX}/assessments", tags=["Assessments"])
app.include_router(employees_router,   prefix=f"{PREFIX}/employees",   tags=["Employees"])
app.include_router(payroll_router,     prefix=f"{PREFIX}/payroll",     tags=["Payroll"])
app.include_router(reports_router,     prefix=f"{PREFIX}/reports",     tags=["Reports"])
app.include_router(agents_router,      prefix=f"{PREFIX}/agents",      tags=["AI Agents"])
app.include_router(portal_router,      prefix=f"{PREFIX}/portal",      tags=["Candidate Portal"])
# Admin move-to-stage endpoints live under /candidates/{id}/move-to-*
app.include_router(portal_router,      prefix=f"{PREFIX}",             tags=["Admin — Stage Actions"])
app.include_router(copilot_router,     prefix=f"{PREFIX}/copilot",     tags=["Recruiter Copilot"])
app.include_router(workflows_router,   prefix=f"{PREFIX}/workflows",   tags=["Autonomous Hiring Workflow"])
app.include_router(github_router,      prefix=f"{PREFIX}",             tags=["GitHub Intelligence"])
app.include_router(comparison_router,  prefix=f"{PREFIX}/candidates",  tags=["Candidate Comparison"])
app.include_router(code_execution_router, prefix=f"{PREFIX}/assessments", tags=["Coding Assessment Intelligence"])
app.include_router(realtime_interview_router, prefix=f"{PREFIX}/interviews/realtime", tags=["Realtime Speech-to-Speech AI Interviewer"])
app.include_router(assessments_v2_router, prefix=f"{PREFIX}/assessments-v2", tags=["Candidate Assessment V2 Platform"])

@app.get("/health", tags=["System"])
def health():
    return {"status": "healthy", "app": settings.APP_NAME, "version": settings.APP_VERSION}

@app.get("/", tags=["System"])
def root():
    return {"status": "ok", "message": "Canditra API running", "docs": "/docs"}
