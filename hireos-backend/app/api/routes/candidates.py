"""Candidate management routes."""
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from fastapi.responses import StreamingResponse
import io
import os
import uuid
try:
    import PyPDF2
except ImportError:
    pass
try:
    import openpyxl
    from openpyxl import Workbook
except ImportError:
    pass

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional, List
from app.core.dependencies import get_db, get_current_user
from app.models.candidate import Candidate, CandidateStage
from app.schemas.candidate import CandidateCreate, CandidateUpdate, CandidateOut
from app.schemas.common import PaginatedResponse

router = APIRouter()

# ─── Column mapping: Google Forms export header → Candidate field ────────────
FORMS_COL_MAP = {
    "full name": "full_name",
    "name": "full_name",
    "email address": "email",
    "email": "email",
    "phone number": "phone",
    "phone": "phone",
    "current company": "current_company",
    "company": "current_company",
    "current role": "current_role",
    "current role / title": "current_role",
    "role": "current_role",
    "title": "current_role",
    "years of experience": "years_of_experience",
    "experience": "years_of_experience",
    "skills": "skills",
    "skills (comma separated)": "skills",
    "linkedin url": "linkedin_url",
    "linkedin": "linkedin_url",
    "resume text": "resume_text",
    "resume text / cover letter": "resume_text",
    "cover letter": "resume_text",
    "location": "location",
    "expected salary": "expected_salary",
}

TEMPLATE_HEADERS = [
    "Timestamp",          # Google Forms always adds this
    "Full Name",
    "Email Address",
    "Phone Number",
    "Current Company",
    "Current Role / Title",
    "Years of Experience",
    "Skills (comma separated)",
    "LinkedIn URL",
    "Location",
    "Resume Text / Cover Letter",
]

SAMPLE_ROW = [
    "2024-01-15 10:30:00",
    "Jane Smith",
    "jane.smith@example.com",
    "+91 98765 43210",
    "Acme Corp",
    "Senior Engineer",
    "5",
    "Python, React, AWS, Docker",
    "https://linkedin.com/in/janesmith",
    "Bangalore, India",
    "Experienced engineer with 5 years in full-stack development...",
]

# ─── Standard CRUD ────────────────────────────────────────────────────────────

@router.post("/", response_model=CandidateOut, status_code=201)
async def create_candidate(data: CandidateCreate, db: AsyncSession = Depends(get_db),
                            _: dict = Depends(get_current_user)):
    candidate = Candidate(**data.model_dump())
    db.add(candidate)
    await db.commit()
    await db.refresh(candidate)
    return candidate

@router.get("/", response_model=PaginatedResponse[CandidateOut])
async def list_candidates(page: int = 1, size: int = 20,
                          job_id: Optional[str] = None,
                          stage: Optional[CandidateStage] = None,
                          db: AsyncSession = Depends(get_db),
                          _: dict = Depends(get_current_user)):
    q = select(Candidate)
    if job_id:
        q = q.where(Candidate.job_id == job_id)
    if stage:
        q = q.where(Candidate.stage == stage)
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    items = (await db.execute(q.offset((page-1)*size).limit(size))).scalars().all()
    return PaginatedResponse(items=items, total=total or 0, page=page, size=size, pages=-(-(total or 1)//size))

@router.get("/forms-template")
async def download_forms_template(_: dict = Depends(get_current_user)):
    """Download a sample Google Forms export template (.xlsx)."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Form Responses 1"

    # Style headers
    from openpyxl.styles import Font, PatternFill, Alignment
    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="1F6FEB", end_color="1F6FEB", fill_type="solid")

    for col_idx, header in enumerate(TEMPLATE_HEADERS, start=1):
        cell = ws.cell(row=1, column=col_idx, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center")
        ws.column_dimensions[cell.column_letter].width = max(len(header) + 4, 20)

    # Add one sample row
    for col_idx, value in enumerate(SAMPLE_ROW, start=1):
        ws.cell(row=2, column=col_idx, value=value)

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=google_forms_candidate_template.xlsx"}
    )

@router.post("/bulk-upload")
async def bulk_upload_candidates(
    job_id: str = Form(...),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    """
    Import candidates from a Google Forms Excel export (.xlsx).
    Accepts the file exported from Google Sheets (Form Responses).
    """
    if not file.filename.lower().endswith((".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="Only Excel (.xlsx) files are supported")

    content = await file.read()
    try:
        wb = openpyxl.load_workbook(io.BytesIO(content))
        ws = wb.active
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read Excel file: {str(e)}")

    # Parse header row → build column index map
    headers = []
    for cell in ws[1]:
        headers.append(str(cell.value or "").strip().lower())

    if not headers or all(h == "" for h in headers):
        raise HTTPException(status_code=400, detail="Excel file appears to have no headers in row 1")

    col_index = {}  # candidate field → 0-based column index
    for col_idx, header in enumerate(headers):
        if header in FORMS_COL_MAP:
            field = FORMS_COL_MAP[header]
            if field not in col_index:
                col_index[field] = col_idx

    if "full_name" not in col_index or "email" not in col_index:
        raise HTTPException(
            status_code=422,
            detail="Excel must have at least 'Full Name' and 'Email Address' columns. "
                   "Please use the provided Google Forms template."
        )

    created = 0
    skipped = 0
    errors = []

    for row_num, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
        if all(v is None or str(v).strip() == "" for v in row):
            continue  # skip completely empty rows

        def get_col(field, default=None):
            idx = col_index.get(field)
            if idx is None:
                return default
            val = row[idx] if idx < len(row) else None
            return str(val).strip() if val is not None else default

        email = get_col("email")
        full_name = get_col("full_name")

        if not email or not full_name:
            errors.append(f"Row {row_num}: Missing required fields (name/email) — skipped")
            skipped += 1
            continue

        # Check for duplicate email
        existing = await db.scalar(select(Candidate).where(Candidate.email == email))
        if existing:
            skipped += 1
            errors.append(f"Row {row_num}: {email} already exists — skipped")
            continue

        # Parse skills
        skills_raw = get_col("skills", "")
        skills = [s.strip() for s in skills_raw.split(",") if s.strip()] if skills_raw else []

        # Parse numeric fields
        try:
            years_exp = float(get_col("years_of_experience", 0) or 0) or None
        except (ValueError, TypeError):
            years_exp = None

        try:
            exp_salary = int(get_col("expected_salary", 0) or 0) or None
        except (ValueError, TypeError):
            exp_salary = None

        candidate = Candidate(
            job_id=job_id,
            full_name=full_name,
            email=email,
            phone=get_col("phone"),
            location=get_col("location"),
            linkedin_url=get_col("linkedin_url"),
            current_company=get_col("current_company"),
            current_role=get_col("current_role"),
            years_of_experience=years_exp,
            expected_salary=exp_salary,
            resume_text=get_col("resume_text"),
            skills=skills,
            stage=CandidateStage.applied,
        )
        db.add(candidate)
        created += 1

    await db.commit()
    return {"created": created, "skipped": skipped, "errors": errors}


@router.get("/{candidate_id}", response_model=CandidateOut)
async def get_candidate(candidate_id: str, db: AsyncSession = Depends(get_db),
                        _: dict = Depends(get_current_user)):
    c = await db.get(Candidate, candidate_id)
    if not c:
        raise HTTPException(404, "Candidate not found")
    return c

@router.patch("/{candidate_id}", response_model=CandidateOut)
async def update_candidate(candidate_id: str, data: CandidateUpdate,
                           db: AsyncSession = Depends(get_db), _: dict = Depends(get_current_user)):
    c = await db.get(Candidate, candidate_id)
    if not c:
        raise HTTPException(404, "Candidate not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(c, k, v)
    await db.commit()
    await db.refresh(c)
    return c

@router.delete("/{candidate_id}", status_code=204)
async def delete_candidate(candidate_id: str, db: AsyncSession = Depends(get_db),
                            _: dict = Depends(get_current_user)):
    c = await db.get(Candidate, candidate_id)
    if not c:
        raise HTTPException(404, "Candidate not found")
    await db.delete(c)
    await db.commit()

@router.post("/parse-resume")
async def parse_resume(file: UploadFile = File(...), _: dict = Depends(get_current_user)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
    
    try:
        content = await file.read()
        
        os.makedirs("uploads/resumes", exist_ok=True)
        file_id = str(uuid.uuid4())
        filename = f"{file_id}.pdf"
        file_path = os.path.join("uploads/resumes", filename)
        
        with open(file_path, "wb") as f:
            f.write(content)
            
        url = f"/uploads/resumes/{filename}"
        
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(content))
        text = ""
        for page in pdf_reader.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
        return {"text": text.strip(), "resume_url": url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error parsing PDF: {str(e)}")
