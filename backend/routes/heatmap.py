from fastapi import APIRouter
from db import get_supabase
from core.logger import get_logger

logger = get_logger("nagarsetu.heatmap")

router = APIRouter()


@router.get("")
def get_heatmap(limit: int = 100):
    logger.info(f"Heatmap fetch: limit={limit}")
    sb = get_supabase()
    resp = sb.table("heatmap_cells") \
             .select("*") \
             .order("composite_risk_score", desc=True) \
             .limit(limit) \
             .execute()
    
    # Map to frontend expected format
    data = []
    for r in resp.data:
        data.append({
            "center_lat": r["center_lat"],
            "center_lon": r["center_lon"],
            "composite_risk_score": r["composite_risk_score"],
            "road_score": r["road_score"],
            "surface_score": r["surface_score"],
            "road_type": r["road_type"],
            "surface": r["surface"],
            "land_use_type": r["land_use_type"],
            "issue_density": r["issue_density"]
        })
    
    logger.info(f"Heatmap returned {len(data)} high-fidelity cells")
    return data
