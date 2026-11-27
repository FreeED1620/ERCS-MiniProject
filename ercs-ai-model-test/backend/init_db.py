"""Initialize SQLite database and import 2,000 unique donor records from ERCS_Unique_Donor_Dataset.xlsx.

Run once:  python init_db.py

The donor dataset is the source of truth for donor profiles. Each donor is a unique record
(identified by Donor ID). This script creates the SQLite database and imports all 2,000 records
without duplication or fabrication.
"""
import os
import sys
import sqlite3
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(HERE, "ercs.db")
# Donor dataset is located at the project root (one level up from backend/)
PROJECT_ROOT = os.path.dirname(HERE)
DONOR_XLSX = os.path.join(PROJECT_ROOT, "ERCS_Unique_Donor_Dataset.xlsx")
if not os.path.exists(DONOR_XLSX):
    DONOR_XLSX = os.path.join(os.path.dirname(PROJECT_ROOT), "ERCS_Unique_Donor_Dataset.xlsx")

DONOR_COLUMNS = [
    "Donor ID",
    "Donor Blood Group",
    "Preferred Travel Radius (km)",
    "Days Since Last Donation",
    "Total Previous Donations",
    "Previous Requests Received",
    "Previous Requests Accepted",
    "Previous Response Rate",
    "Average Response Time (min)",
    "Preferred Contact Hours",
    "Days Since Last Contact",
]

CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS donors (
    donor_id TEXT PRIMARY KEY,
    donor_blood_group TEXT,
    preferred_travel_radius_km REAL,
    days_since_last_donation INTEGER,
    total_previous_donations INTEGER,
    previous_requests_received INTEGER,
    previous_requests_accepted INTEGER,
    previous_response_rate REAL,
    average_response_time_min REAL,
    preferred_contact_hours TEXT,
    days_since_last_contact INTEGER
);
"""

INSERT_SQL = """
INSERT OR IGNORE INTO donors (
    donor_id, donor_blood_group, preferred_travel_radius_km,
    days_since_last_donation, total_previous_donations,
    previous_requests_received, previous_requests_accepted,
    previous_response_rate, average_response_time_min,
    preferred_contact_hours, days_since_last_contact
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
"""


def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute(CREATE_TABLE_SQL)
    conn.commit()

    # Check if donors already loaded
    count = conn.execute("SELECT COUNT(*) FROM donors").fetchone()[0]
    if count > 0:
        print(f"Database already contains {count} donors. Skipping import.")
        conn.close()
        return

    if not os.path.exists(DONOR_XLSX):
        raise FileNotFoundError(f"Donor dataset not found at {DONOR_XLSX}")

    df = pd.read_excel(DONOR_XLSX)
    missing = [c for c in DONOR_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Missing columns in donor dataset: {missing}")

    rows = []
    for _, row in df.iterrows():
        rows.append((
            str(row["Donor ID"]),
            str(row["Donor Blood Group"]),
            float(row["Preferred Travel Radius (km)"]),
            int(row["Days Since Last Donation"]),
            int(row["Total Previous Donations"]),
            int(row["Previous Requests Received"]),
            int(row["Previous Requests Accepted"]),
            float(row["Previous Response Rate"]) if pd.notna(row["Previous Response Rate"]) else None,
            float(row["Average Response Time (min)"]) if pd.notna(row["Average Response Time (min)"]) else None,
            str(row["Preferred Contact Hours"]),
            int(row["Days Since Last Contact"]),
        ))

    conn.executemany(INSERT_SQL, rows)
    conn.commit()
    imported = conn.execute("SELECT COUNT(*) FROM donors").fetchone()[0]
    print(f"Imported {imported} unique donors into {DB_PATH}")
    conn.close()


if __name__ == "__main__":
    init_db()
