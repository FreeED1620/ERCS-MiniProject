"""Inference, donor ranking and Top-K ranking evaluation with the SAVED model.

Run:  python src/predict.py

The model is NOT retrained here. Ranking uses the raw predicted probability of
Responded = 1 (predict_proba) - no 0.5 (or any) classification threshold is applied.
"""
import os, sys
import joblib, numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *            # FEATURES, TARGET, TIME_COL, SHEET, DATA_FILE, MODEL_FILE, chronological_split

HERE = os.path.dirname(os.path.abspath(__file__))
PROB = "Predicted Response Probability"
LIST_COLUMNS = ["Rank", "Donor ID", "Donor Blood Group", "Distance to Hospital (km)", "Urgency", PROB]


def _find(name, sub):           # works in a flat folder or in the ercs2/{data,models}/ layout
    for p in (os.path.join(HERE, name), os.path.join(os.path.dirname(HERE), sub, name)):
        if os.path.exists(p):
            return p
    raise FileNotFoundError(name)


def load_model(path=None):
    return joblib.load(path or _find(MODEL_FILE, "models"))


def predict_response_probability(records, model=None):
    """Predicted probability that Responded = 1 for each row (blanks are handled by the pipeline)."""
    model = model or load_model()
    return model.predict_proba(records[FEATURES])[:, 1]


def rank_donors(records, model=None):
    """Return ALL columns of the records plus the probability and a Rank column, sorted from the
    highest to the lowest probability. No threshold is used - only the order matters.
    The backend must already have filtered blood compatibility, medical eligibility and travel radius."""
    out = records.copy()
    out[PROB] = predict_response_probability(out, model)
    out = out.sort_values(PROB, ascending=False, kind="stable").reset_index(drop=True)
    out.insert(0, "Rank", np.arange(1, len(out) + 1))
    return out


def ranked_donor_list(records, model=None, top_n=None):
    """The ranked list ERCS shows: Rank | Donor ID | Donor Blood Group | Distance | Urgency | Probability."""
    out = rank_donors(records, model)[LIST_COLUMNS]
    return out.head(top_n) if top_n else out


# ----------------------------- Top-K ranking evaluation -----------------------------
def topk_evaluation(test, model=None, ks=(5, 10, 20), pool_size=50, seed=42):
    """Do real responders concentrate near the top of the ranking?

    Each Request ID in this dataset has only ONE donor row, so real per-request candidate lists do
    not exist. We therefore SIMULATE requests: the test rows are shuffled (fixed seed) and cut into
    pools of `pool_size` 'eligible donors'; each pool is ranked by predicted probability.

    For each K:
      Precision@K = share of the top-K donors that really responded (mean over pools)
      Baseline    = response rate of a pool, i.e. what a random ordering would give
      Lift        = Precision@K / Baseline   (1.0 = no better than random)
      Recall@K    = share of the pool's real responders that appear in the top-K
    """
    model = model or load_model()
    test = test.copy()
    test[PROB] = predict_response_probability(test, model)
    order = np.random.default_rng(seed).permutation(len(test))
    rows = []
    for k in ks:
        prec, base, rec = [], [], []
        for start in range(0, len(order) - pool_size + 1, pool_size):       # full pools only
            pool = test.iloc[order[start:start + pool_size]].sort_values(PROB, ascending=False, kind="stable")
            y = pool[TARGET].to_numpy()
            if y.sum() == 0:
                continue                                                      # no responder -> recall undefined
            prec.append(y[:k].mean()); base.append(y.mean()); rec.append(y[:k].sum() / y.sum())
        rows.append({"K": k, "Precision@K": np.mean(prec), "Random baseline": np.mean(base),
                     "Lift": np.mean(prec) / np.mean(base), "Recall@K": np.mean(rec), "Pools": len(prec)})
    return pd.DataFrame(rows).set_index("K")


def topk_whole_test_set(test, model=None, ks=(5, 10, 20)):
    """Same idea with ONE pool = the whole test set (a much larger, 'needle in a haystack' pool)."""
    p = predict_response_probability(test, model or load_model())
    y = test[TARGET].to_numpy()[np.argsort(-p, kind="stable")]
    return pd.DataFrame({"K": ks, "Precision@K": [y[:k].mean() for k in ks],
                         "Random baseline": y.mean()}).set_index("K")


if __name__ == "__main__":
    model = load_model()
    df = pd.read_excel(_find(DATA_FILE, "data"), sheet_name=SHEET)
    _, test = chronological_split(df)                    # same untouched chronological test set

    # 1) Example ranked donor list: 12 donors pretended to be eligible for one hospital request
    pool = test.sample(12, random_state=3)
    ranked = ranked_donor_list(pool, model)
    ranked[PROB] = ranked[PROB].round(3)
    print("Ranked donor list (sorted by predicted probability; no threshold applied)\n")
    print(ranked.to_string(index=False))

    # 2) Top-K evaluation
    pd.set_option("display.float_format", lambda v: f"{v:.3f}")
    print(f"\nTop-K evaluation - simulated requests of 50 eligible donors each ({len(test)//50} pools from the test set)")
    print(topk_evaluation(test, model).to_string())
    print("\nTop-K on the whole test set as one pool (4000 donors)")
    print(topk_whole_test_set(test, model).to_string())
