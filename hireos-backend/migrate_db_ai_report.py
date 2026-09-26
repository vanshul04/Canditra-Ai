import sqlite3

def migrate():
    try:
        conn = sqlite3.connect("hireos.db")
        cursor = conn.cursor()
        try:
            cursor.execute("ALTER TABLE candidates ADD COLUMN ai_report JSON;")
            print("Added ai_report")
        except Exception as e:
            print("ai_report might already exist:", e)
            
        conn.commit()
        conn.close()
        print("Migration successful")
    except Exception as e:
        print(f"Error connecting to DB: {e}")

if __name__ == "__main__":
    migrate()
