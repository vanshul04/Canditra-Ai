import sqlite3

def migrate():
    try:
        conn = sqlite3.connect("hireos.db")
        cursor = conn.cursor()
        
        try:
            cursor.execute("ALTER TABLE candidates ADD COLUMN last_email_sent DATETIME;")
            print("Added last_email_sent")
        except Exception as e:
            print("last_email_sent might already exist:", e)
            
        try:
            cursor.execute("ALTER TABLE candidates ADD COLUMN is_selected BOOLEAN DEFAULT 0;")
            print("Added is_selected")
        except Exception as e:
            print("is_selected might already exist:", e)
            
        conn.commit()
        conn.close()
        print("Migration successful")
    except Exception as e:
        print(f"Error connecting to DB: {e}")

if __name__ == "__main__":
    migrate()
