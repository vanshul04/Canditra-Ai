import unittest
import asyncio
from app.services.code_executor import execute_python_sandbox
from app.services.sql_executor import execute_sql_sandbox


class TestAssessmentV2Engines(unittest.TestCase):

    def test_python_code_execution_engine(self):
        code = """
def solution(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        diff = target - num
        if diff in seen:
            return [seen[diff], i]
        seen[num] = i
    return []
"""
        test_cases = [
            {"id": 1, "input": "[2, 7, 11, 15], 9", "expected_output": "[0, 1]"},
            {"id": 2, "input": "[3, 2, 4], 6", "expected_output": "[1, 2]"}
        ]
        res = execute_python_sandbox(code, test_cases)
        self.assertEqual(res["passed_count"], 2)
        self.assertEqual(res["pass_rate"], 100.0)

    def test_sql_execution_engine(self):
        schema = "CREATE TABLE employees (id INT, name TEXT, salary INT);"
        seed = "INSERT INTO employees VALUES (1, 'Alice', 95000), (2, 'Bob', 60000), (3, 'Charlie', 85000);"
        query = "SELECT name, salary FROM employees WHERE salary > 80000 ORDER BY salary DESC;"
        expected = [{"name": "Alice", "salary": 95000}, {"name": "Charlie", "salary": 85000}]
        
        res = execute_sql_sandbox(schema, seed, query, expected)
        self.assertTrue(res["success"])
        self.assertTrue(res["passed"])
        self.assertEqual(res["row_count"], 2)
        self.assertEqual(res["rows"][0]["name"], "Alice")


if __name__ == "__main__":
    unittest.main()
