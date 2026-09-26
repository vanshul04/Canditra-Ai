# Canditra — Autonomous AI HR & Realtime Assessment Platform

![Canditra Platform](https://img.shields.io/badge/Canditra-Autonomous%20AI%20HR-blue?style=for-the-badge)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi)
![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react)
![LiveKit](https://img.shields.io/badge/LiveKit-WebRTC-FF4F00?style=for-the-badge)
![Gemini Live](https://img.shields.io/badge/Gemini_Live-Multimodal-4285F4?style=for-the-badge&logo=google)

Canditra is a full-stack, enterprise-grade AI recruitment platform built with **React 18**, **FastAPI**, **LiveKit WebRTC**, **Gemini Live**, and **SQLAlchemy 2**. It automates candidate sourcing, skill testing, realtime video interviewing, and hiring decisions through specialized AI agents and sandboxed evaluation engines.

---

## Key Capabilities

### 1. Realtime Speech-to-Speech AI Video Interviewer
- **Native Realtime Voice Transport**: Powered by LiveKit WebRTC and Gemini Live API for sub-second, bi-directional audio streaming.
- **VAD Barge-in Interruption**: Candidates can interrupt the AI at any moment; speech synthesis cancels instantly and transitions to candidate listening mode.
- **Interviewer Personas**: Switch between **Sarah (AI HR Manager)** for behavioral/cultural alignment and **Alex (Senior Tech Lead)** for deep architectural probing.
- **Project & Resume Grounding**: Probes candidate technical claims (e.g. *"I built a YOLO smart parking system"*) with multi-level depth escalation (Level 1 Definition → Level 6 Architecture).
- **Recruiter Live Monitor**: Watch live video call streams, real-time transcript feeds, and evidence signals (`/admin/interview-monitor/:sessionId`).

### 2. Candidate Assessment V2 Platform
- **LeetCode / HackerRank Style IDE**: Dual split-pane workspace with problem statements, test cases, schema viewer, and interactive code editor.
- **Sandboxed Code Execution Engine**: Subprocess-isolated Python runner with memory limiters, execution timeouts, and test case pass rates.
- **Isolated SQL Query Sandbox**: In-memory SQLite sandbox with schema initialization, seed data execution, and output table verification.
- **Multi-Signal Proctoring**: Webcam monitoring, microphone noise check, total lockdown fullscreen enforcement, tab visibility tracking, and event severity timeline.

### 3. Recruiter Copilot & Grounded RAG Assistant
- Grounded recruiter assistant executing database tools (`search_candidates`, `get_candidate`, `get_pipeline_status`) to answer queries without hallucinating candidate details.

### 4. Candidate Intelligence & GitHub Agent
- Analyzes candidate repositories, commit frequency, primary languages, documentation quality, testing suites, CI/CD pipelines, and Docker configurations.

### 5. Candidate Side-by-Side Comparison
- Objective matrix comparing candidates across resume match, technical assessment breakdown, interview scores, skill matrices (`Strong`, `Partial`, `Missing`), and project evidence.

---

## Architecture

```
                                +---------------------------+
                                |  Canditra React Frontend  |
                                +-------------+-------------+
                                              |
                        +---------------------+---------------------+
                        |                                           |
                        v                                           v
        +---------------+---------------+           +---------------+---------------+
        |   FastAPI REST & JWT Auth     |           | LiveKit WebRTC Audio Stream   |
        +---------------+---------------+           +---------------+---------------+
                        |                                           |
        +---------------+---------------+                           v
        |  SQLAlchemy 2 / SQLite / DB   |           +---------------+---------------+
        +---------------+---------------+           | Gemini Live Realtime Agent    |
                        |                           +---------------+---------------+
        +---------------+---------------+                           |
        | Sandboxed Code & SQL Workers  |<--------------------------+
        +-------------------------------+
```

---

## Getting Started

### Prerequisites
- Node.js 18+ & npm
- Python 3.10+
- LiveKit Account / API keys (optional for local mock voice)

### 1. Backend Setup

```bash
cd hireos-backend

# Create virtual environment
python -m venv venv
.\venv\Scripts\activate   # Linux/macOS: source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Seed initial database
python seed.py

# Start FastAPI server
python -m uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup

```bash
cd hireos-frontend

# Install dependencies
npm install

# Start Vite dev server
npm run dev
```

- **Recruiter Dashboard**: `http://localhost:3000`
- **Candidate Portal**: `http://localhost:3000/portal/login`
- **API Documentation**: `http://localhost:8000/docs`

---

## Default Login Credentials

| Role | Email | Password | Access Level |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@canditra.ai` | `Admin@123` | Full Administrative Access |
| **Recruiter** | `recruiter@canditra.ai` | `Rec@12345` | Candidate & Job Management |

---

## Project Structure

```
Canditra/
├── hireos-backend/
│   ├── app/
│   │   ├── api/routes/        # REST API Routers (auth, jobs, candidates, assessments_v2, realtime_interview, copilot)
│   │   ├── core/              # Config & JWT Security Dependencies
│   │   ├── db/                # SQLAlchemy session & Base registry
│   │   ├── models/            # Database Models (Candidate, Job, AssessmentV2, RealtimeInterviewSession)
│   │   ├── schemas/           # Pydantic Schemas
│   │   └── services/          # Business logic, Code Executor, SQL Executor, Prep Engine, State Machine
│   ├── tests/                 # Unit test suite
│   ├── seed.py                # Database Seeder
│   └── requirements.txt
└── hireos-frontend/
    ├── src/
    │   ├── api/               # Axios API client with JWT interceptor
    │   ├── components/        # Layout, Copilot, GitHub Panel, Comparison Modal, Trace Panel
    │   ├── context/           # AuthContext
    │   └── pages/             # Dashboard, Candidates, CandidateTwin, AssessmentAdmin, portal/
    ├── package.json
    └── vite.config.js
```

---

## License

Distributed under the [MIT License](LICENSE).
