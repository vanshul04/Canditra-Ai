"""End-to-end HTTP/async-database regression coverage using an isolated database."""
import unittest
import tempfile
from pathlib import Path
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.main import app
from app.core.dependencies import get_db
from app.core.security import create_access_token
from app.db.session import Base
from app.services.agents import candidate_twin_agent


class TestCandidateTwinAPI(unittest.IsolatedAsyncioTestCase):

    async def asyncSetUp(self):
        self.tmp_dir = tempfile.TemporaryDirectory()
        db_path = Path(self.tmp_dir.name) / "test.db"
        self.engine = create_async_engine(f"sqlite+aiosqlite:///{db_path}")
        async with self.engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        self.factory = async_sessionmaker(self.engine, expire_on_commit=False)

        async def test_db():
            async with self.factory() as session:
                yield session

        app.dependency_overrides[get_db] = test_db
        candidate_twin_agent.settings.GROQ_API_KEY = ""
        candidate_twin_agent.settings.ANTHROPIC_API_KEY = ""

    async def asyncTearDown(self):
        app.dependency_overrides.clear()
        await self.engine.dispose()
        self.tmp_dir.cleanup()

    def headers(self, role="recruiter"):
        return {"Authorization": "Bearer " + create_access_token({"sub": "test-recruiter", "role": role})}

    async def test_existing_auth_reports_and_route_families(self):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            registered = await http.post("/api/v1/auth/register", json={
                "full_name": "Regression Recruiter", "email": "regression@example.com", "password": "Test-only-password-2026", "role": "recruiter"})
            self.assertEqual(registered.status_code, 201)

            login = await http.post("/api/v1/auth/login", json={"email": "regression@example.com", "password": "Test-only-password-2026"})
            self.assertEqual(login.status_code, 200)

            auth = {"Authorization": "Bearer " + login.json()["access_token"]}
            for path in ["/api/v1/auth/me", "/api/v1/jobs/", "/api/v1/candidates/", "/api/v1/employees/", "/api/v1/payroll/",
                         "/api/v1/reports/overview", "/api/v1/reports/hiring", "/api/v1/reports/workforce", "/api/v1/agents/status"]:
                response = await http.get(path, headers=auth)
                self.assertEqual(response.status_code, 200, f"Failed on {path}: {response.text}")


if __name__ == "__main__":
    unittest.main()
