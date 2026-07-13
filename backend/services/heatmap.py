import uuid
from services.overpass import query_road_data, query_land_use
from services.ward import haversine_km
from services.weather import get_weather_data
from db import get_supabase
from core.logger import get_logger

logger = get_logger("nagarsetu.heatmap")

CELL_STEP = 0.00225          # ~250m at Mumbai latitude
CELL_RADIUS_KM = 0.125       # 125m — only count issues within this radius (B-03)


def _snap_to_grid(val: float, step: float = CELL_STEP) -> float:
    # Use format string for stable precision to satisfy lint/type-checker
    return float(f"{(round(val / step) * step):.6f}")
def compute_risk_breakdown(lat: float, lon: float) -> dict:
    """
    Computes a detailed risk breakdown for a specific lat/lon (snapped to grid).
    Returns steps for XAI.
    """
    cell_lat = _snap_to_grid(lat)
    cell_lon = _snap_to_grid(lon)

    road_data = query_road_data(cell_lat, cell_lon)
    road_score = road_data["road_score"]
    surface_score = road_data["surface_score"]
    
    land_data = query_land_use(cell_lat, cell_lon)
    land_use_score = land_data["score"]
    
    weather = get_weather_data()
    weather_risk = weather["risk"]

    sb = get_supabase()
    all_active = (
        sb.table("issues")
        .select("lat, lon")
        .neq("status", "RESOLVED")
        .execute()
    )
    nearby_count = sum(
        1 for r in (all_active.data or [])
        if r.get("lat") and r.get("lon")
        and haversine_km(cell_lat, cell_lon, r["lat"], r["lon"]) <= CELL_RADIUS_KM
    )
    issue_density = min(nearby_count / 5.0, 1.0)
    
    road_type = road_data.get("road_type", "Unknown")
    surface_type = road_data.get("surface", "Unknown")
    land_type = land_data.get("type", "Unknown")

    congestion_idx = int(road_score * 100)
    
    # If types are Unknown, they should not contribute to risk (Truth-First)
    effective_surface_score = surface_score if surface_type != "Unknown" else 0.0
    effective_land_score = land_use_score if land_type != "Unknown" else 0.0

    # Breakdown steps for XAI (Dynamic - Only show verified data)
    steps = [
        {"label": "Grid Snap", "value": f"{cell_lat}, {cell_lon}", "impact": 0},
    ]

    if road_type != "Unknown":
        steps.append({"label": f"Road: {road_type}", "value": f"Index {congestion_idx}/100", "multiplier": 0.4, "desc": "Calculated congestion based on street classification"})
    
    if surface_type != "Unknown":
        steps.append({"label": f"Surface: {surface_type}", "value": surface_score, "multiplier": 0.2, "desc": f"Hazard weight for detected material"})
    
    if land_type != "Unknown":
        steps.append({"label": f"Land: {land_type}", "value": land_use_score, "multiplier": 0.2, "desc": f"Zoning: {land_type} area"})
    
    steps.append({"label": f"Weather: {weather['desc']}", "value": f"{weather_risk}x", "multiplier": 0.1, "desc": "Seasonal environmental surcharge"})

    if nearby_count > 0:
        steps.append({"label": "Issue Density", "value": issue_density, "multiplier": 0.1, "desc": f"{nearby_count} active reports within 250m grid"})

    composite_risk_score = round(
        (road_score * 0.4)
        + (effective_surface_score * 0.2)
        + (effective_land_score * 0.2)
        + ((weather_risk - 1.0) * 0.1)
        + (issue_density * 0.1),
        4,
    )

    return {
        "center_lat": cell_lat,
        "center_lon": cell_lon,
        "composite_risk_score": composite_risk_score,
        "road_score": road_score,
        "surface_score": surface_score,
        "land_use_score": land_use_score,
        "issue_density": issue_density,
        "road_type": road_type,
        "surface": surface_type,
        "land_use_type": land_type,
        "steps": steps
    }


def update_heatmap_cell(lat: float, lon: float):
    """
    Compute and upsert a heatmap cell for the 250m grid square containing (lat, lon).
    """
    try:
        breakdown = compute_risk_breakdown(lat, lon)
        cell_lat = breakdown["center_lat"]
        cell_lon = breakdown["center_lon"]
        
        logger.info(
            f"Heatmap update ({cell_lat}, {cell_lon}): risk={breakdown['composite_risk_score']}"
        )

        sb = get_supabase()
        existing = sb.table("heatmap_cells").select("*") \
                    .eq("center_lat", cell_lat) \
                    .eq("center_lon", cell_lon) \
                    .execute()

        # Stable cell ID based on coordinates for upsert safety
        cell_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, f"{cell_lat}_{cell_lon}"))

        record = {
            "cell_id":              cell_id,
            "center_lat":           cell_lat,
            "center_lon":           cell_lon,
            "road_score":           breakdown["road_score"],
            "surface_score":        breakdown["surface_score"],
            "land_use_score":       breakdown["land_use_score"],
            "issue_density":        breakdown["issue_density"],
            "composite_risk_score": breakdown["composite_risk_score"],
            "road_type":            breakdown["road_type"],
            "surface":              breakdown["surface"],
            "land_use_type":        breakdown["land_use_type"],
            "last_updated":         "now()",
        }

        if existing.data:
            sb.table("heatmap_cells").update(record) \
            .eq("center_lat", cell_lat) \
            .eq("center_lon", cell_lon) \
            .execute()
        else:
            sb.table("heatmap_cells").insert(record).execute()
            
    except Exception as e:
        logger.error(f"Graceful fallback: Failed to update heatmap cell: {e}")
        # We don't raise here to allow the probe response to still return to the frontend
