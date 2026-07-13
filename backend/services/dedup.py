from db import get_supabase
from typing import Optional
from services.ward import haversine_km
from core.logger import get_logger

logger = get_logger("nagarsetu.dedup")


def check_duplicate(lat: float, lon: float, level1: str, threshold_km: float = 0.05) -> Optional[dict]:
    sb = get_supabase()
    response = (
        sb.table("issues")
        .select("id, lat, lon, confirmation_count, status")
        .eq("level1", level1)
        .neq("status", "RESOLVED")
        .execute()
    )
    for issue in response.data:
        if issue["lat"] is None or issue["lon"] is None:
            continue
        dist = haversine_km(lat, lon, issue["lat"], issue["lon"])
        if dist <= threshold_km:
            logger.info(f"Duplicate found: existing issue {issue['id'][:8]} is {dist * 1000:.0f}m away (threshold={threshold_km * 1000:.0f}m)")
            return issue

    logger.info(f"No duplicate found for {level1} at ({lat:.4f}, {lon:.4f})")
    return None


def merge_duplicate(existing_id: str, new_user_id: str) -> dict:
    sb = get_supabase()
    existing = sb.table("issues").select("confirmation_count").eq("id", existing_id).single().execute()
    new_count = existing.data["confirmation_count"] + 1

    sb.table("issues").update({"confirmation_count": new_count, "updated_at": "now()"}).eq("id", existing_id).execute()
    logger.info(f"Merged into issue {existing_id[:8]}: confirmation_count → {new_count}")

    return {"duplicate_of": existing_id, "confirmation_count": new_count}
