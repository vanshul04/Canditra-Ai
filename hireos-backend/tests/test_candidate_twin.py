"""Synthetic fixtures only: no production database, emails, uploads or live AI calls."""
import json
import unittest
from datetime import datetime, timezone

from pydantic import ValidationError

from app.models.candidate import Candidate, CandidateStage
from app.models.job import Job
from app.models.assessment import Assessment, AssessmentSubmission, AssessmentType
from app.models.interview import Interview
from app.schemas.candidate_twin import Evidence, SimulationRequest
from app.services.candidate_twin import build_twin, simulate, mentions, valid_score
from app.services.agents import candidate_twin_agent as agent


def candidate(**kwargs):
    values = dict(id="test-candidate", full_name="Test Candidate", job_id="test-job", skills=[],
                  stage=CandidateStage.applied, created_at=datetime(2026, 1, 1, tzinfo=timezone.utc))
    values.update(kwargs)
    return Candidate(**values)


def job(**kwargs):
    values = dict(id="test-job", title="Engineer", department="Engineering", required_skills=[])
    values.update(kwargs)
    return Job(**values)


class TestCandidateTwin(unittest.TestCase):

    def test_missing_data_does_not_create_scores_or_history(self):
        twin = build_twin(candidate(), job())
        self.assertTrue(all(d.score is None for d in twin.career_dna))
        self.assertTrue(all(s.score is None for s in twin.scores))
        self.assertIsNone(twin.technical_readiness)
        self.assertFalse(twin.skill_gaps)
        self.assertFalse(next(s for s in twin.sections if s.title.startswith("Risk Signals")).insights)
        self.assertEqual([e.title for e in twin.timeline], ["Candidate Added", "Current Status"])

    def test_skill_comparison_aliases_negation_duplicates_and_simulation(self):
        c = candidate(skills=["python", "Docker"], resume_text="Built Python APIs.\nI have no Docker experience.\nUsed k8s to deploy services.")
        j = job(required_skills=["Python", "PYTHON", "Docker", "Kubernetes", "Java"])
        twin = build_twin(c, j)
        self.assertEqual([(g.skill, g.status) for g in twin.skill_gaps], [
            ("Python", "matched"), ("Docker", "partial"), ("Kubernetes", "partial"), ("Java", "missing")])
        self.assertEqual(twin.technical_readiness, 50)
        result = simulate(twin, ["Docker", "docker", "k8s"])
        self.assertEqual(result.simulated_readiness, 75)
        self.assertEqual(result.change, 25)

    def test_skill_token_boundaries(self):
        self.assertFalse(mentions("JavaScript", "Java"))
        self.assertFalse(mentions("Django", "Go"))
        self.assertTrue(mentions("C++ project", "C++"))
        self.assertTrue(mentions("Used Node.js", "Node.js"))

    def test_invalid_legacy_scores_are_unavailable(self):
        self.assertIsNone(valid_score(-1))
        self.assertIsNone(valid_score(101))

    def test_simulation_request_limits(self):
        for payload in [{"skills": []}, {"skills": [" "]}, {"skills": ["x"] * 11}]:
            with self.assertRaises(ValidationError):
                SimulationRequest.model_validate(payload)


if __name__ == "__main__":
    unittest.main()
