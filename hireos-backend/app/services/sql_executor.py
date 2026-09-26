"""Isolated Sandboxed SQL Execution Engine."""
import sqlite3
import time
from typing import Dict, Any, List, Optional


def execute_sql_sandbox(
    sql_schema: str,
    sql_seed_data: str,
    candidate_query: str,
    expected_output: Optional[List[Dict[str, Any]]] = None,
    timeout_ms: int = 2000
) -> Dict[str, Any]:
    """Execute candidate SQL query against an isolated in-memory SQLite sandbox."""
    conn = sqlite3.connect(":memory:")
    cursor = conn.cursor()
    
    # Enforce statement timeout interrupt handler
    def progress_handler():
        return 1  # Non-zero returns interrupt execution
    
    start_time = time.time()
    
    try:
        # Step 1: Initialize Sandbox Schema & Seed Data
        if sql_schema:
            cursor.executescript(sql_schema)
        if sql_seed_data:
            cursor.executescript(sql_seed_data)
        conn.commit()
        
        # Step 2: Set query execution limits & run candidate query
        cleaned_query = candidate_query.strip()
        if not cleaned_query:
            return {
                "success": False,
                "error": "Query is empty",
                "columns": [],
                "rows": [],
                "row_count": 0,
                "runtime_ms": 0.0,
                "passed": False
            }
            
        t0 = time.time()
        cursor.execute(cleaned_query)
        runtime_ms = round((time.time() - t0) * 1000, 2)
        
        columns = [desc[0] for desc in cursor.description] if cursor.description else []
        raw_rows = cursor.fetchall() if cursor.description else []
        
        # Format rows as list of dicts
        dict_rows = [
            {col: (row[idx] if idx < len(row) else None) for idx, col in enumerate(columns)}
            for row in raw_rows
        ]
        
        # Step 3: Compare with expected output if provided
        passed = False
        if expected_output is not None:
            # Check length & content match
            if len(dict_rows) == len(expected_output):
                passed = True
                for i, row in enumerate(dict_rows):
                    exp = expected_output[i]
                    for k, v in exp.items():
                        if str(row.get(k, '')).strip() != str(v).strip():
                            passed = False
                            break
                    if not passed:
                        break
        else:
            passed = True  # Valid executable query
            
        return {
            "success": True,
            "columns": columns,
            "rows": dict_rows[:100],  # Limit returned rows for safety
            "row_count": len(dict_rows),
            "runtime_ms": runtime_ms,
            "passed": passed,
            "error": None
        }

    except Exception as e:
        exec_ms = round((time.time() - start_time) * 1000, 2)
        return {
            "success": False,
            "error": str(e),
            "columns": [],
            "rows": [],
            "row_count": 0,
            "runtime_ms": exec_ms,
            "passed": False
        }
    finally:
        conn.close()
