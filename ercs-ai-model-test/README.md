# ERCS AI Model Test

This is a standalone testing/demonstration application for the existing ERCS donor-response AI model. It wraps the existing trained scikit-learn Pipeline and demonstrates the full ERCS workflow: blood request submission ? donor retrieval ? constraint-based filtering ? ML prediction ? donor ranking.

It is NOT the final ERCS application. The model is not retrained, modified, or replaced.

## Project structure

```
ercs-ai-model-test/
??? ERCS_Unique_Donor_Dataset.xlsx   # 2,000 unique synthetic donor records (source of truth)
??? README.md
??? backend/
?   ??? main.py                      # FastAPI app with /health, /metadata, /predict, /rank-donors
?   ??? common.py                    # Feature definitions (17 features, categorical/numerical split)
?   ??? predict.py                   # Model loading + prediction utilities (unchanged from original)
?   ??? init_db.py                   # SQLite DB setup + donor import script
?   ??? requirements.txt             # Backend Python dependencies
?   ??? model/
?   ?   ??? ercs_donor_response_model.pkl  # Existing trained model (copy, untouched)
?   ??? ercs.db                      # SQLite database (created after running init_db.py)
?
??? frontend2/                       # React + Vite + Tailwind frontend
    ??? src/
    ?   ??? App.jsx                  # Main UI: Single Test + Donor Ranking tabs
    ??? package.json
    ??? tailwind.config.js
    ??? postcss.config.js
    ??? vite.config.js
    ??? index.html
```

## Model details

- **Model file:** `backend/model/ercs_donor_response_model.pkl`
- **Type:** scikit-learn Pipeline (preprocessing + LogisticRegression)
- **Features (17 total):** Donor Blood Group, Preferred Travel Radius (km), Days Since Last Donation, Total Previous Donations, Previous Requests Received, Previous Requests Accepted, Previous Response Rate, Average Response Time (min), Preferred Contact Hours, Days Since Last Contact, Blood Group Required, Units Required, Urgency, Request Time, Day of Week, Distance to Hospital (km), Contact During Preferred Hours
- **Preprocessing:** Numeric features imputed with median + StandardScaler; categorical features imputed with most frequent + OneHotEncoder (handle_unknown='ignore')
- **Missing values:** Handled by the pipeline as defined in the original training code
- **Prediction:** Uses `predict_proba()` - displays probability of `Responded = 1`. No arbitrary 0.5 threshold is used for ranking.

The training data and donor dataset mentioned in the supplied project files are synthetic.

## ERCS workflow

1. **User submits a blood request** ? Required blood group, units required, urgency, request time, day of week, distance to hospital, contact during preferred hours.
2. **Retrieve donors** ? All 2,000 unique donor records are loaded from the SQLite database (imported from `ERCS_Unique_Donor_Dataset.xlsx`).
3. **Constraint-based filtering** ? Donors are filtered by:
   - **Blood group compatibility** (red-cell donation rules, not exact match ? e.g. O- can donate to any type)
   - **Travel radius** ? Donor's `Preferred Travel Radius (km)` must be >= `Distance to Hospital (km)` for this request
4. **ML input preparation** ? For each eligible donor, all 17 features are constructed in the exact order and format expected by the trained model. `Contact During Preferred Hours` is computed from the donor's `Preferred Contact Hours` and the request's `Request Time` ("Yes" if Preferred == "Anytime" or Preferred == Request Time, else "No").
5. **ML prediction** ? Each donor's feature row is passed to the existing model's `predict_proba()` to get P(Responded = 1).
6. **Rank and display** ? Donors are sorted by predicted probability, highest first. Rank, donor ID, blood group, distance, and predicted probability are shown.

## Setup

### Backend

```bash
cd backend
pip install -r requirements.txt
python init_db.py          # Creates SQLite DB and imports 2,000 donor records
uvicorn main:app --reload
```

The API will be available at http://localhost:8000

- `GET /health` - confirms API running, model loaded, and donor count
- `GET /metadata` - returns feature/categorical value info and blood compatibility map
- `POST /predict` - predicts response probability for a single donor-request scenario
- `POST /rank-donors` - full ERCS workflow: filter + predict + rank

### Frontend

```bash
cd frontend2
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

## Usage

1. **Single Test tab:** Fill in donor information, blood request details, and contact context. Click "Predict Response" to see the real model's predicted probability for one donor-request pairing.
2. **Donor Ranking tab:** Enter blood request details only. Click "Rank Donors" to retrieve donors from the database, apply blood compatibility and travel radius filters, run predictions for each eligible donor, and display them ranked by probability (highest first).

If no donors pass the constraints, a clear message is shown.

## Important notes

- The existing trained model is used as-is. No retraining, modification, or redesign of the ML model.
- All predictions come from `predict_proba()` on the supplied model.
- Donor ranking uses predicted probabilities directly - no classification threshold is applied.
- The donor dataset (`ERCS_Unique_Donor_Dataset.xlsx`) contains 2,000 unique synthetic donors. It is imported into SQLite once via `init_db.py`.
- Blood group compatibility uses standard red-cell donation rules (not exact match).
- The application is a demonstration wrapper around the existing model only. The dataset is synthetic.
