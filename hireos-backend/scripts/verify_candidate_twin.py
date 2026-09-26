"""Live API + built frontend smoke test. Requires Playwright and headless Edge.

Run from the outer workspace with Python dependencies installed. Uses disposable
SQLite data, no dotenv files, no real AI calls, and blocks external browser traffic.
"""
import functools
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from playwright.sync_api import expect, sync_playwright

BACKEND = Path(__file__).resolve().parents[1]
DIST = BACKEND.parent / "hireos-frontend" / "dist"


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


class SPAHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not Path(self.translate_path(self.path)).is_file():
            self.path = "/index.html"
        super().do_GET()

    def log_message(self, *args):
        pass


def main():
    assert (DIST / "index.html").exists(), "Run frontend build first"
    with tempfile.TemporaryDirectory(prefix="hireos-twin-check-") as tmp:
        api_port, web_port = free_port(), free_port()
        api_url = f"http://127.0.0.1:{api_port}"
        web_url = f"http://127.0.0.1:{web_port}"
        env = {**os.environ, "PYTHONPATH": str(BACKEND), "DATABASE_URL": f"sqlite+aiosqlite:///{Path(tmp) / 'test.db'}",
               "DEBUG": "false", "GROQ_API_KEY": "", "ANTHROPIC_API_KEY": "",
               "SECRET_KEY": "isolated-test-key-not-for-production", "PYTHONIOENCODING": "utf-8"}
        # Fixture setup occurs in a subprocess to use the isolated DB/settings only.
        fixture = """
import asyncio
from app.db.session import init_db, SessionLocal
from app.models.user_v2 import User, UserRole
from app.core.security import hash_password
asyncio.run(init_db())
with SessionLocal() as db:
    db.add(User(full_name='Test Recruiter', email='smoke@example.com', role=UserRole.recruiter,
                hashed_password=hash_password('isolated-test-password')))
    db.commit()
"""
        subprocess.run([sys.executable, "-c", fixture], cwd=tmp, env=env, check=True, capture_output=True)
        process = subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(api_port)],
                                   cwd=tmp, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        server = ThreadingHTTPServer(("127.0.0.1", web_port), functools.partial(SPAHandler, directory=str(DIST)))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with httpx.Client(base_url=api_url, timeout=10) as http:
                for _ in range(80):
                    try:
                        if http.get("/health").status_code == 200:
                            break
                    except httpx.HTTPError:
                        pass
                    time.sleep(0.25)
                else:
                    raise AssertionError("Uvicorn did not start")
                assert http.get("/health").json()["status"] == "healthy"
                schema = http.get("/openapi.json").json()
                for path in ["/api/v1/candidates/{candidate_id}/twin", "/api/v1/portal/interview/score", "/api/v1/agents/recruitment/analyze"]:
                    assert path in schema["paths"]
                response = http.post("/api/v1/auth/login", json={"email": "smoke@example.com", "password": "isolated-test-password"})
                assert response.status_code == 200
                token = response.json()["access_token"]
                http.headers["Authorization"] = "Bearer " + token
                job = http.post("/api/v1/jobs/", json={"title": "Smoke Engineer", "department": "Engineering", "description": "Build APIs", "required_skills": ["Python", "Docker"]})
                assert job.status_code == 201
                response = http.post("/api/v1/candidates/", json={"job_id": job.json()["id"], "full_name": "Synthetic Candidate", "email": "synthetic@example.com", "skills": ["Python"], "resume_text": "Built Python services and tests.\nNo Docker experience."})
                assert response.status_code == 201
                cid = response.json()["id"]
                path = f"/api/v1/candidates/{cid}"
                patched = http.patch(path, json={"ai_overall_score": 0, "ai_report": {"scores": {"technical_depth": 70, "communication": 0, "problem_solving": 65}}})
                assert patched.status_code == 200
                before = http.get(path).json()
                # Independently smoke other existing route families (registration regression is separate).
                for route in ["/api/v1/reports/overview", "/api/v1/reports/hiring", "/api/v1/reports/workforce", "/api/v1/employees/", "/api/v1/payroll/", "/api/v1/agents/status"]:
                    assert http.get(route).status_code == 200, route
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(channel="msedge", headless=True)
                    context = browser.new_context(viewport={"width": 1440, "height": 1000})
                    context.add_init_script("localStorage.setItem('hireos_token', " + json.dumps(token) + "); localStorage.setItem('hireos_role', 'recruiter');")
                    page = context.new_page()
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    def route_request(route):
                        parsed = urlsplit(route.request.url)
                        if "/api/v1/" in parsed.path:
                            target = parsed.path + ("?" + parsed.query if parsed.query else "")
                            result = http.request(route.request.method, target, content=route.request.post_data,
                                                  headers={"Content-Type": "application/json"})
                            route.fulfill(status=result.status_code, body=result.content,
                                          content_type=result.headers.get("content-type", "application/json"))
                        elif parsed.netloc == f"127.0.0.1:{web_port}":
                            route.continue_()
                        else:
                            route.fulfill(status=204, body="")
                    page.route("**/*", route_request)
                    page.goto(web_url + "/candidates")
                    page.get_by_text("Synthetic Candidate", exact=True).click()
                    expect(page.get_by_text("Candidate Profile", exact=True)).to_be_visible()
                    page.get_by_role("link", name="Candidate Twin", exact=True).click()
                    expect(page.get_by_role("heading", name="Candidate Twin", exact=True)).to_be_visible()
                    expect(page.get_by_role("heading", name="Career DNA", exact=True)).to_be_visible()
                    expect(page.locator(".recharts-radar-polygon")).to_be_visible()
                    page.get_by_text("Why this score?", exact=True).first.click()
                    expect(page.get_by_text("Positive factors", exact=True).first).to_be_visible()
                    expect(page.get_by_text("0/100", exact=True).first).to_be_visible()
                    page.get_by_role("checkbox", name="Docker", exact=True).check()
                    page.get_by_role("button", name="Simulate selected skills", exact=True).click()
                    expect(page.get_by_role("heading", name="AI Simulation", exact=True)).to_be_visible()
                    expect(page.get_by_text("50 → 100/100 (+50)", exact=True)).to_be_visible()
                    assert http.get(path).json() == before
                    page.get_by_role("button", name="Enrich with AI", exact=True).click()
                    expect(page.get_by_text("AI enrichment unavailable or failed validation; evidence-only view retained. No scores were invented.", exact=True)).to_be_visible()
                    page.set_viewport_size({"width": 768, "height": 1024})
                    expect(page.get_by_role("heading", name="Candidate Timeline", exact=True)).to_be_visible()
                    page.goto(web_url + "/candidates/missing/twin")
                    expect(page.get_by_role("alert")).to_contain_text("Candidate not found")
                    assert not errors, errors
                    browser.close()
                print("PASS: live Uvicorn startup, OpenAPI, existing login and six route families, candidate-profile navigation, radar, zero-score explanation, simulation read-only behavior, provider fallback, narrow viewport and missing-candidate UI.")
        finally:
            server.shutdown()
            server.server_close()
            process.terminate()
            process.wait(timeout=10)


if __name__ == "__main__":
    main()
