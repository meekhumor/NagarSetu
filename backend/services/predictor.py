import pickle
from pathlib import Path
from datetime import date, timedelta
import numpy as np

from db import get_supabase

WEIGHTS_PATH = Path(__file__).parent.parent / "models" / "ward_risk_predictor.pkl"

WARDS = [
    "A", "B", "C", "D", "E", "F/N", "F/S", "G/N", "G/S",
    "H/E", "H/W", "K/E", "K/W", "L", "M/E", "M/W",
    "N", "P/N", "P/S", "R/N", "R/S", "R/C", "S", "T",
]

WARD_ENCODER = {w: i for i, w in enumerate(WARDS)}

_model = None


def _load_model():
    global _model
    if _model is not None:
        return _model
    if not WEIGHTS_PATH.exists():
        return None
    with open(WEIGHTS_PATH, "rb") as f:
        _model = pickle.load(f)
    return _model


def _tier(count: int) -> str:
    if count >= 15:
        return "Critical"
    if count >= 8:
        return "High"
    if count >= 3:
        return "Medium"
    return "Low"


def predict_ward_risks():
    model = _load_model()
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    week_str = week_start.isoformat()
    week_of_year = week_start.isocalendar()[1]
    month = week_start.month
    is_monsoon = 1 if month in (6, 7, 8, 9) else 0

    sb = get_supabase()

    rows = []
    for ward in WARDS:
        ward_enc = WARD_ENCODER[ward]

        hist = (
            sb.table("issues")
            .select("created_at")
            .eq("ward", ward)
            .execute()
        )
        prev_1w_count = len([
            i for i in hist.data
            if i["created_at"] >= (today - timedelta(days=7)).isoformat()
        ])
        prev_4w_avg = len(hist.data) / 4.0 if hist.data else 0.0
        prev_4w_max = prev_1w_count

        if model:
            features = np.array([[
                ward_enc, week_of_year, month, is_monsoon,
                prev_1w_count, prev_4w_avg, prev_4w_max, 0,
            ]])
            predicted_count = max(0, int(model.predict(features)[0]))
            fi = dict(zip(
                ["ward", "week_of_year", "month", "is_monsoon", "prev_1w", "prev_4w_avg", "prev_4w_max", "type"],
                model.feature_importances_.tolist() if hasattr(model, "feature_importances_") else [0] * 8,
            ))
        else:
            predicted_count = max(prev_1w_count, int(prev_4w_avg))
            fi = {"prev_1w": 0.5, "is_monsoon": 0.3, "week_of_year": 0.2}

        rows.append({
            "ward": ward,
            "week_start": week_str,
            "predicted_count": predicted_count,
            "predicted_tier": _tier(predicted_count),
            "feature_importances": fi,
            "predicted_at": "now()",
        })

    if rows:
        sb.table("ward_predictions").upsert(rows, on_conflict="ward,week_start").execute()
