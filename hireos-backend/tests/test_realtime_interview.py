import unittest
import time
from jose import jwt
from app.core.config import settings
from app.services.livekit_service import generate_livekit_token


class TestRealtimeVoiceInterview(unittest.TestCase):

    def test_generate_livekit_token(self):
        token = generate_livekit_token(
            room_name="test-room-123",
            identity="cand-001",
            name="Alice Smith"
        )
        self.assertIsNotNone(token)
        self.assertTrue(len(token) > 20)

        # Decode token and verify JWT claims
        decoded = jwt.decode(token, settings.LIVEKIT_API_SECRET, algorithms=["HS256"])
        self.assertEqual(decoded["iss"], settings.LIVEKIT_API_KEY)
        self.assertEqual(decoded["sub"], "cand-001")
        self.assertEqual(decoded["name"], "Alice Smith")
        self.assertEqual(decoded["video"]["room"], "test-room-123")
        self.assertTrue(decoded["video"]["roomJoin"])
        self.assertTrue(decoded["video"]["canPublish"])


if __name__ == "__main__":
    unittest.main()
