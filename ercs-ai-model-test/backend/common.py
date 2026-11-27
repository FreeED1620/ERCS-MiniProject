"""Shared column lists and the preprocessing + Logistic Regression pipeline."""
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

DATA_FILE = "ERCS_Synthetic_ML_Interaction_Dataset.xlsx"
MODEL_FILE = "ercs_donor_response_model.pkl"
SHEET = "Interaction Dataset"
TARGET = "Responded (1/0)"
TIME_COL = "Interaction DateTime"

CATEGORICAL = ["Donor Blood Group", "Preferred Contact Hours", "Blood Group Required",
               "Urgency", "Request Time", "Day of Week", "Contact During Preferred Hours"]
NUMERICAL = ["Preferred Travel Radius (km)", "Days Since Last Donation", "Total Previous Donations",
             "Previous Requests Received", "Previous Requests Accepted", "Previous Response Rate",
             "Average Response Time (min)", "Days Since Last Contact", "Units Required",
             "Distance to Hospital (km)"]
FEATURES = CATEGORICAL + NUMERICAL          # the 17 agreed features (IDs, datetime, target excluded)


def build_pipeline(C=1.0, class_weight=None):
    """Imputers + OneHotEncoder + StandardScaler + LogisticRegression in ONE pipeline.
    Fitting it on training rows learns medians/categories/scales from training data only."""
    numeric = Pipeline([("impute", SimpleImputer(strategy="median")),   # blanks in Avg Response Time / Days Since Last Contact
                        ("scale", StandardScaler())])
    categorical = Pipeline([("impute", SimpleImputer(strategy="most_frequent")),
                            ("onehot", OneHotEncoder(handle_unknown="ignore"))])
    pre = ColumnTransformer([("num", numeric, NUMERICAL), ("cat", categorical, CATEGORICAL)])
    return Pipeline([("preprocess", pre),
                     ("classifier", LogisticRegression(C=C, class_weight=class_weight, max_iter=2000, random_state=42))])


def chronological_split(df, train_fraction=0.8):
    """Sort by time; earliest 80% = train, latest 20% = test."""
    df = df.sort_values(TIME_COL).reset_index(drop=True)
    k = int(len(df) * train_fraction)
    return df.iloc[:k], df.iloc[k:]
