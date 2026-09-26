import sqlite3

def migrate():
    try:
        conn = sqlite3.connect("hireos.db")
        cursor = conn.cursor()
        try:
            cursor.execute("ALTER TABLE candidates ADD COLUMN resume_url VARCHAR;")
            print("Added resume_url")
        except Exception as e:
            print("resume_url might already exist:", e)
            
        conn.commit()
        conn.close()
        print("Migration successful")
    except Exception as e:
        print(f"Error connecting to DB: {e}")

if __name__ == "__main__":
    migrate()
