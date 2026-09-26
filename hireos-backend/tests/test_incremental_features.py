import unittest
import asyncio
from app.services.github_service import extract_username, analyze_github_profile
from app.services.code_executor import execute_python_sandbox


class TestIncrementalFeatures(unittest.TestCase):

    def test_github_extract_username(self):
        self.assertEqual(extract_username("https://github.com/octocat"), "octocat")
        self.assertEqual(extract_username("octocat"), "octocat")
        self.assertEqual(extract_username("@octocat"), "octocat")
        self.assertIsNone(extract_username(""))

    def test_code_sandbox_execution(self):
        code = """
def solution(a, b):
    return a + b
"""
        test_cases = [
            {"input": "2, 3", "expected_output": "5"},
            {"input": "10, 20", "expected_output": "30"}
        ]
        res = execute_python_sandbox(code, test_cases)
        self.assertEqual(res["passed_count"], 2)
        self.assertEqual(res["total_test_cases"], 2)
        self.assertEqual(res["pass_rate"], 100.0)

    def test_code_sandbox_timeout(self):
        code = """
import time
def solution():
    time.sleep(5)
    return True
"""
        test_cases = [{"input": "", "expected_output": "True"}]
        res = execute_python_sandbox(code, test_cases, timeout_sec=1.0)
        self.assertEqual(res["passed_count"], 0)
        self.assertIn("Timed Out", res["test_case_breakdown"][0]["actual_output"])


if __name__ == "__main__":
    unittest.main()
