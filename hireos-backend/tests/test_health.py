import unittest
from httpx import AsyncClient, ASGITransport
from app.main import app


class TestHealthEndpoints(unittest.IsolatedAsyncioTestCase):

    async def test_root(self):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
            r = await c.get("/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "ok")

    async def test_health(self):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
            r = await c.get("/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "healthy")


if __name__ == "__main__":
    unittest.main()
