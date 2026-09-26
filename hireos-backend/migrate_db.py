import sqlite3

def migrate():
    try:
        conn = sqlite3.connect("hireos.db")
        cursor = conn.cursor()
        try:
            cursor.execute("ALTER TABLE candidates ADD COLUMN ai_overall_score FLOAT;")
            print("Added ai_overall_score")
        except Exception as e:
            print("ai_overall_score might already exist:", e)
            
        try:
            cursor.execute("ALTER TABLE candidates ADD COLUMN ai_risk_level VARCHAR;")
            print("Added ai_risk_level")
        except Exception as e:
            print("ai_risk_level might already exist:", e)
            
        conn.commit()
        conn.close()
        print("Migration successful")
    except Exception as e:
        print(f"Error connecting to DB: {e}")

if __name__ == "__main__":
    migrate()
