from fastapi import APIRouter
from typing import Optional, List
from pydantic import BaseModel
from db import get_supabase
from datetime import date, timedelta
from core.logger import get_logger

logger = get_logger("nagarsetu.predictions")

router = APIRouter()


@router.get("/wards")
def get_predictions(week_start: Optional[str] = None):
    if not week_start:
        today = date.today()
        week_start = (today - timedelta(days=today.weekday())).isoformat()
    logger.info(f"Ward predictions fetch: week_start={week_start}")
    sb = get_supabase()
    resp = sb.table("ward_predictions").select("*").eq("week_start", week_start).execute()
    logger.info(f"Ward predictions returned: {len(resp.data)} wards")
    return resp.data


@router.get("/hotspots")
def get_top_hotspots(limit: int = 5):
    """
    Returns the top N high-risk hotspots based on combined risk scores from heatmap_cells.
    """
    logger.info(f"Top hotspots fetch: limit={limit}")
    sb = get_supabase()
    # Fetch cells with highest risk
    resp = sb.table("heatmap_cells") \
             .select("center_lat, center_lon, composite_risk_score, road_score, issue_density, road_type, surface, land_use_type") \
             .order("composite_risk_score", desc=True) \
             .limit(limit) \
             .execute()
    
    return resp.data


class ProbeRequest(BaseModel):
    lat: float
    lon: float

@router.post("/probe")
def probe_location(req: ProbeRequest):
    """
    Trigger real-time risk pipeline for a specific location.
    Returns XAI breakdown.
    """
    from services.heatmap import compute_risk_breakdown, update_heatmap_cell
    
    logger.info(f"Risk Probe triggered for: {req.lat}, {req.lon}")
    
    # 1. Compute detailed breakdown
    breakdown = compute_risk_breakdown(req.lat, req.lon)
    
    # 2. Async update DB (optional but good for persistence)
    try:
        update_heatmap_cell(req.lat, req.lon)
    except Exception as e:
        logger.error(f"Failed to update heatmap cell during probe: {e}")
        
    return breakdown
