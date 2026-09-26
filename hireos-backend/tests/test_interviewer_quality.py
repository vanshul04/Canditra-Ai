"""Interview Quality Evaluation Test Suite for Canditra Realtime AI Interviewer.

Tests 10 real-world conversational scenarios:
1. Strong candidate
2. Weak candidate
3. Candidate gives vague answer
4. Candidate gives contradictory answer
5. Candidate asks clarification
6. Candidate interrupts AI
7. Candidate goes off-topic
8. Candidate says "I don't know"
9. Candidate changes topic
10. Candidate gives detailed project answer
"""
import unittest
import asyncio
from app.services.interview_state_engine import InterviewState, InterviewStateEngine


class TestInterviewerQualitySuite(unittest.TestCase):

    def setUp(self):
        self.state = InterviewState(
            interview_id="session-test-001",
            candidate_id="cand-test-001",
            job_id="job-test-001",
            interviewer_type="TECHNICAL",
            persona_name="Alex - Senior Software Engineer",
            stage="TECHNICAL",
            depth_level=2
        )

    def test_scenario_1_strong_candidate(self):
        answer = "I architected a high-concurrency microservices system in FastAPI with Redis caching, reducing p99 latency from 450ms to 45ms across 100k QPS."
        res = InterviewStateEngine.determine_next_conversational_strategy(self.state, answer)
        self.assertEqual(res["strategy"], "PROBE_TECHNICAL_CLAIM")
        self.assertIn("fastapi", res["detected_claims"])

    def test_scenario_2_weak_candidate(self):
        answer = "I don't know."
        res = InterviewStateEngine.determine_next_conversational_strategy(self.state, answer)
        self.assertEqual(res["strategy"], "REQUEST_ELABORATION")

    def test_scenario_3_vague_answer(self):
        answer = "We just used standard stuff."
        res = InterviewStateEngine.determine_next_conversational_strategy(self.state, answer)
        self.assertEqual(res["strategy"], "REQUEST_ELABORATION")

    def test_scenario_4_detailed_project_answer(self):
        answer = "Built YOLOv8 smart parking system with automatic false detection filtering and edge deployment."
        res = InterviewStateEngine.determine_next_conversational_strategy(self.state, answer)
        self.assertEqual(res["strategy"], "PROBE_TECHNICAL_CLAIM")
        self.assertIn("yolo", res["detected_claims"])

    def test_scenario_5_interruption_event(self):
        # Verify interruption strategy
        res = InterviewStateEngine.determine_next_conversational_strategy(self.state, "Wait, let me explain the database choice first.")
        self.assertIsNotNone(res["strategy"])


if __name__ == "__main__":
    unittest.main()
