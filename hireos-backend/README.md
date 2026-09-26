# HireOS Backend — FastAPI + PostgreSQL

Autonomous AI HR Platform backend powering all recruitment, interview, assessment, and payroll operations through specialized Claude AI agents.

---

## Quick Start

### 1. Prerequisites
- Python 3.12+
- PostgreSQL 15+ (or Docker)
- Anthropic API key

### 2. Clone & Setup
```bash
cd hireos-backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 3. Configure Environment
```bash
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY and database credentials
```

### 4. Start with Docker (Recommended)
```bash
docker-compose up -d
python scripts/seed.py          # Seed initial data
```

### 5. Or Start Locally (PostgreSQL must be running)
```bash
python scripts/seed.py          # Create tables + seed data
uvicorn app.main:app --reload --port 8000
```

### 6. Open API Docs
- Swagger UI: http://localhost:8000/docs
- ReDoc:       http://localhost:8000/redoc

---

## API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register a new HR user |
| POST | `/api/v1/auth/login` | Login, receive JWT |
| GET  | `/api/v1/auth/me` | Get current user |

### Jobs
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/jobs/` | Create job posting |
| GET  | `/api/v1/jobs/` | List jobs (paginated, filterable) |
| GET  | `/api/v1/jobs/{id}` | Get single job |
| PATCH | `/api/v1/jobs/{id}` | Update job |
| DELETE | `/api/v1/jobs/{id}` | Delete job |

### Candidates
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/candidates/` | Add candidate |
| GET  | `/api/v1/candidates/` | List (filter by job, stage) |
| GET  | `/api/v1/candidates/{id}` | Get candidate |
| PATCH | `/api/v1/candidates/{id}` | Update stage/notes |

### Interviews
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/interviews/` | Schedule interview |
| GET  | `/api/v1/interviews/candidate/{id}` | Get candidate's interviews |
| PATCH | `/api/v1/interviews/{id}/complete` | Mark complete + save scores |

### Assessments
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/assessments/` | Create assessment |
| GET  | `/api/v1/assessments/{id}` | Get assessment |
| POST | `/api/v1/assessments/{id}/submit` | Submit answers |
| GET  | `/api/v1/assessments/{id}/submissions` | Get all submissions |

### Employees
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/employees/` | Onboard employee |
| GET  | `/api/v1/employees/` | List employees |
| GET  | `/api/v1/employees/{id}` | Get employee |
| PATCH | `/api/v1/employees/{id}` | Update employee |

### Payroll
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/payroll/process` | Process single payslip |
| POST | `/api/v1/payroll/process-bulk` | Process entire department |
| GET  | `/api/v1/payroll/` | List payroll records |
| PATCH | `/api/v1/payroll/{id}/mark-paid` | Mark as paid |

### Reports
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/reports/overview` | KPI overview |
| GET | `/api/v1/reports/hiring` | Hiring funnel analytics |
| GET | `/api/v1/reports/workforce` | Workforce distribution |
| GET | `/api/v1/reports/payroll-summary` | Monthly payroll summary |

### AI Agents (Claude-powered)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/agents/recruitment/analyze` | Score resume vs JD |
| POST | `/api/v1/agents/interview/generate-questions` | Generate interview questions |
| POST | `/api/v1/agents/interview/evaluate` | Evaluate candidate answers |
| POST | `/api/v1/agents/assessment/generate` | Generate skill test |
| POST | `/api/v1/agents/assessment/grade` | Auto-grade submission |
| POST | `/api/v1/agents/hiring/decide` | Final hiring decision |
| GET  | `/api/v1/agents/status` | Agent network status |

---

## Architecture

```
app/
├── main.py                    # FastAPI app entrypoint
├── core/
│   ├── config.py              # Environment settings
│   ├── security.py            # JWT + bcrypt
│   └── dependencies.py        # DI: get_db, get_current_user
├── db/
│   ├── session.py             # Async SQLAlchemy engine
│   └── base.py                # Model registry for Alembic
├── models/                    # SQLAlchemy ORM models
│   ├── user.py
│   ├── job.py
│   ├── candidate.py
│   ├── interview.py
│   ├── assessment.py
│   ├── employee.py
│   └── payroll.py
├── schemas/                   # Pydantic request/response models
│   ├── auth.py
│   ├── job.py
│   ├── candidate.py
│   └── common.py
├── api/routes/                # Route handlers
│   ├── auth.py
│   ├── jobs.py
│   ├── candidates.py
│   ├── interviews.py
│   ├── assessments.py
│   ├── employees.py
│   ├── payroll.py
│   ├── reports.py
│   └── agents.py              # AI Agent REST API
└── services/agents/           # Claude AI agent logic
    ├── recruitment_agent.py
    ├── interview_agent.py
    ├── assessment_agent.py
    └── hiring_agent.py

migrations/                    # Alembic migrations
scripts/seed.py                # DB seeder
docker-compose.yml             # Postgres + Redis + API
Dockerfile
```

---

## Database Migrations

```bash
# Generate migration after model changes
alembic revision --autogenerate -m "describe change"

# Apply migrations
alembic upgrade head

# Rollback one step
alembic downgrade -1
```

---

## Default Credentials (after seeding)
- Email: `admin@hireos.ai`
- Password: `Admin@123`

> **Change these immediately in production.**

---

## Tech Stack
- **Framework**: FastAPI 0.115
- **ORM**: SQLAlchemy 2.0 (async)
- **DB**: PostgreSQL 16
- **Auth**: JWT (python-jose) + bcrypt (passlib)
- **AI**: Anthropic Claude claude-sonnet-4-20250514
- **Migrations**: Alembic
- **Containerization**: Docker + Docker Compose
