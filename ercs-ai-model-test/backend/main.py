from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Dict, Any
import sys
import os
import sqlite3
import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FEATURES, CATEGORICAL, NUMERICAL
from predict import load_model, predict_response_probability

MODEL = None
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ercs.db")


@asynccontextmanager
async def lifespan(app: FastAPI):
    global MODEL
    try:
        model_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "model", "ercs_donor_response_model.pkl")
        MODEL = load_model(model_path)
    except Exception as e:
        raise RuntimeError(f"Failed to load model: {e}")
    yield


app = FastAPI(
    title="ERCS AI Model Test API",
    description="Test the existing ERCS donor-response model",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictRequest(BaseModel):
    data: Dict[str, Any]


class RankDonorsRequest(BaseModel):
    blood_group_required: str
    units_required: int = Field(..., ge=1)
    urgency: str
    request_time: str
    day_of_week: str
    distance_to_hospital_km: float = Field(..., ge=0)


# Red-cell donation compatibility: donor can give to recipient
# O- is universal donor; O can give to + recipients of any type;
# A-/A+ can give to A+/AB+; B-/B+ can give to B+/AB+; AB-/AB+ can give to AB+ only;
# Rh- can give to Rh+ and Rh-; Rh+ can only give to Rh+.
COMPATIBILITY = {
    "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
    "O+": ["O+", "A+", "B+", "AB+"],
    "A-": ["A-", "A+", "AB-", "AB+"],
    "A+": ["A+", "AB+"],
    "B-": ["B-", "B+", "AB-", "AB+"],
    "B+": ["B+", "AB+"],
    "AB-": ["AB-", "AB+"],
    "AB+": ["AB+"],
}


@app.get("/health")
def health():
    if MODEL is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    db_ok = os.path.exists(DB_PATH)
    donor_count = 0
    if db_ok:
        conn = sqlite3.connect(DB_PATH)
        try:
            donor_count = conn.execute("SELECT COUNT(*) FROM donors").fetchone()[0]
        finally:
            conn.close()
    return {
        "status": "ok",
        "model_loaded": True,
        "database_loaded": db_ok,
        "donor_count": donor_count,
        "features": FEATURES,
    }


@app.get("/metadata")
def metadata():
    return {
        "features": FEATURES,
        "categorical": CATEGORICAL,
        "numerical": NUMERICAL,
        "categorical_values": {
            "Donor Blood Group": ["A+", "A-", "AB+", "AB-", "B+", "B-", "O+", "O-"],
            "Preferred Contact Hours": ["Afternoon", "Anytime", "Evening", "Morning"],
            "Blood Group Required": ["A+", "A-", "AB+", "AB-", "B+", "B-", "O+", "O-"],
            "Urgency": ["Emergency", "Routine", "Urgent"],
            "Request Time": ["Afternoon", "Evening", "Morning"],
            "Day of Week": ["Friday", "Monday", "Saturday", "Sunday", "Thursday", "Tuesday", "Wednesday"],
            "Contact During Preferred Hours": ["No", "Yes"],
        },
        "compatibility": COMPATIBILITY,
    }


@app.post("/predict")
def predict(req: PredictRequest):
    if MODEL is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    try:
        data = req.data
        missing = [f for f in FEATURES if f not in data]
        if missing:
            raise HTTPException(status_code=400, detail=f"Missing required features: {missing}")

        sanitized = {}
        for f in FEATURES:
            val = data[f]
            if val is None or (isinstance(val, str) and val.strip() == ""):
                sanitized[f] = np.nan
            else:
                sanitized[f] = val

        row = pd.DataFrame([sanitized])[FEATURES]
        for col in NUMERICAL:
            row[col] = pd.to_numeric(row[col], errors="coerce")

        proba = predict_response_probability(row, MODEL)
        p1 = float(proba[0])
        p0 = float(1.0 - p1)
        return {
            "probability_responded_1": p1,
            "probability_responded_0": p0,
            "predicted_response_probability": p1,
            "predicted_response_probability_pct": round(p1 * 100.0, 1),
            "responded_pct": round(p1 * 100.0, 1),
            "not_responded_pct": round(p0 * 100.0, 1),
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Prediction error: {str(e)}")


@app.post("/rank-donors")
def rank_donors(req: RankDonorsRequest):
    """Full ERCS workflow: retrieve donors, filter by blood compatibility & travel radius,
    run ML model predictions, and return ranked results."""
    if MODEL is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    if not os.path.exists(DB_PATH):
        raise HTTPException(status_code=503, detail="Donor database not initialized. Run init_db.py first.")

    if req.blood_group_required not in COMPATIBILITY:
        raise HTTPException(status_code=400, detail=f"Invalid blood group required: {req.blood_group_required}")
    valid_request_times = ["Afternoon", "Evening", "Morning"]
    if req.request_time not in valid_request_times:
        raise HTTPException(status_code=400, detail=f"Invalid request time: {req.request_time}")
    valid_days = ["Friday", "Monday", "Saturday", "Sunday", "Thursday", "Tuesday", "Wednesday"]
    if req.day_of_week not in valid_days:
        raise HTTPException(status_code=400, detail=f"Invalid day of week: {req.day_of_week}")
    valid_urgency = ["Emergency", "Routine", "Urgent"]
    if req.urgency not in valid_urgency:
        raise HTTPException(status_code=400, detail=f"Invalid urgency: {req.urgency}")

    conn = sqlite3.connect(DB_PATH)
    try:
        donors_df = pd.read_sql_query("SELECT * FROM donors", conn)
    finally:
        conn.close()

    compatible_donor_groups = [
        bg for bg, recipients in COMPATIBILITY.items() if req.blood_group_required in recipients
    ]

    if donors_df.empty:
        return {
            "request": req.model_dump(),
            "compatible_donor_groups": compatible_donor_groups,
            "total_donors_retrieved": 0,
            "eligible_donors": 0,
            "filtered_out_reasons": {},
            "ranked_donors": [],
            "message": "No donor records found in database.",
        }

    total_retrieved = len(donors_df)
    filter_reasons = {
        "blood_group_incompatible": 0,
        "outside_travel_radius": 0,
    }

    # --- Constraint 1: Blood group compatibility ---
    donors_df = donors_df.copy()
    donors_df["blood_compatible"] = donors_df["donor_blood_group"].isin(compatible_donor_groups)
    incompatible_count = int((~donors_df["blood_compatible"]).sum())
    filter_reasons["blood_group_incompatible"] = incompatible_count
    donors_df = donors_df[donors_df["blood_compatible"]].copy()

    # --- Constraint 2: Travel radius ---
    donors_df["within_radius"] = donors_df["preferred_travel_radius_km"] >= req.distance_to_hospital_km
    outside_radius_count = int((~donors_df["within_radius"]).sum())
    filter_reasons["outside_travel_radius"] = outside_radius_count
    eligible_df = donors_df[donors_df["within_radius"]].copy()

    eligible_count = len(eligible_df)

    if eligible_count == 0:
        return {
            "request": req.model_dump(),
            "compatible_donor_groups": compatible_donor_groups,
            "total_donors_retrieved": total_retrieved,
            "eligible_donors": 0,
            "filtered_out_reasons": filter_reasons,
            "ranked_donors": [],
            "message": "No eligible donors found after applying blood compatibility and travel radius constraints.",
        }

    # --- Prepare ML input features (17 features) ---
    # Keep missing numeric values as NaN so the trained SimpleImputer(strategy="median") handles them as designed.
    ml_rows = []
    for _, donor in eligible_df.iterrows():
        pch = donor["preferred_contact_hours"]
        cdp = "Yes" if (pch == "Anytime" or pch == req.request_time) else "No"

        ml_rows.append({
            "Donor ID": donor["donor_id"],
            "Donor Blood Group": donor["donor_blood_group"],
            "Preferred Travel Radius (km)": float(donor["preferred_travel_radius_km"]) if pd.notna(donor["preferred_travel_radius_km"]) else np.nan,
            "Days Since Last Donation": int(donor["days_since_last_donation"]) if pd.notna(donor["days_since_last_donation"]) else np.nan,
            "Total Previous Donations": int(donor["total_previous_donations"]) if pd.notna(donor["total_previous_donations"]) else np.nan,
            "Previous Requests Received": int(donor["previous_requests_received"]) if pd.notna(donor["previous_requests_received"]) else np.nan,
            "Previous Requests Accepted": int(donor["previous_requests_accepted"]) if pd.notna(donor["previous_requests_accepted"]) else np.nan,
            "Previous Response Rate": float(donor["previous_response_rate"]) if pd.notna(donor["previous_response_rate"]) else np.nan,
            "Average Response Time (min)": float(donor["average_response_time_min"]) if pd.notna(donor["average_response_time_min"]) else np.nan,
            "Preferred Contact Hours": pch,
            "Days Since Last Contact": int(donor["days_since_last_contact"]) if pd.notna(donor["days_since_last_contact"]) else np.nan,
            "Blood Group Required": req.blood_group_required,
            "Units Required": int(req.units_required),
            "Urgency": req.urgency,
            "Request Time": req.request_time,
            "Day of Week": req.day_of_week,
            "Distance to Hospital (km)": float(req.distance_to_hospital_km),
            "Contact During Preferred Hours": cdp,
        })

    ml_df = pd.DataFrame(ml_rows)

    missing_ml = [f for f in FEATURES if f not in ml_df.columns]
    if missing_ml:
        raise HTTPException(status_code=500, detail=f"Missing ML features: {missing_ml}")

    # --- Run model predictions ---
    ml_df_input = ml_df[FEATURES].copy()
    probabilities = predict_response_probability(ml_df_input, MODEL)

    ml_df["predicted_response_probability"] = probabilities
    ml_df = ml_df.sort_values("predicted_response_probability", ascending=False, kind="stable").reset_index(drop=True)
    ml_df.insert(0, "Rank", range(1, len(ml_df) + 1))

    ranked_results = []
    for _, row in ml_df.iterrows():
        prob = float(row["predicted_response_probability"])
        ranked_results.append({
            "rank": int(row["Rank"]),
            "donor_id": row["Donor ID"],
            "donor_blood_group": row["Donor Blood Group"],
            "distance_to_hospital_km": float(row["Distance to Hospital (km)"]),
            "preferred_travel_radius_km": float(row["Preferred Travel Radius (km)"]) if pd.notna(row["Preferred Travel Radius (km)"]) else None,
            "preferred_contact_hours": row["Preferred Contact Hours"],
            "contact_during_preferred_hours": row["Contact During Preferred Hours"],
            "previous_response_rate": float(row["Previous Response Rate"]) if pd.notna(row["Previous Response Rate"]) else None,
            "total_previous_donations": int(row["Total Previous Donations"]) if pd.notna(row["Total Previous Donations"]) else None,
            "days_since_last_donation": int(row["Days Since Last Donation"]) if pd.notna(row["Days Since Last Donation"]) else None,
            "days_since_last_contact": int(row["Days Since Last Contact"]) if pd.notna(row["Days Since Last Contact"]) else None,
            "previous_requests_received": int(row["Previous Requests Received"]) if pd.notna(row["Previous Requests Received"]) else None,
            "previous_requests_accepted": int(row["Previous Requests Accepted"]) if pd.notna(row["Previous Requests Accepted"]) else None,
            "average_response_time_min": float(row["Average Response Time (min)"]) if pd.notna(row["Average Response Time (min)"]) else None,
            "predicted_response_probability": prob,
            "predicted_response_probability_pct": round(prob * 100.0, 1),
        })

    return {
        "request": req.model_dump(),
        "compatible_donor_groups": compatible_donor_groups,
        "total_donors_retrieved": total_retrieved,
        "eligible_donors": eligible_count,
        "filtered_out_reasons": filter_reasons,
        "ranked_donors": ranked_results,
    }
