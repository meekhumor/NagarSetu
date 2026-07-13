import httpx
import time
from typing import Optional
from core.logger import get_logger

logger = get_logger("nagarsetu.overpass")

OVERPASS_URL = "https://overpass.kumi.systems/api/interpreter"

INFRA_WEIGHTS = {
    "hospital": 1.5,
    "school": 1.3,
    "junction": 1.3,
    "arterial": 1.2,
}

# B-10: TTL-aware cache — entries expire after 24 hours
CACHE_TTL = 86400  # seconds
_cache: dict[str, dict] = {}   # key → {"data": ..., "ts": float}


def _cache_get(key: str):
    entry = _cache.get(key)
    if entry and (time.time() - entry["ts"]) < CACHE_TTL:
        return entry["data"]
    return None


def _cache_set(key: str, data):
    _cache[key] = {"data": data, "ts": time.time()}


def _overpass_query(query: str) -> dict:
    cached = _cache_get(query)
    if cached is not None:
        logger.debug("Overpass Cache Hit")
        return cached
    
    logger.info(f"Overpass Network Request initiated ({len(query)} bytes)")
    resp = httpx.post(OVERPASS_URL, data={"data": query}, timeout=10.0)
    resp.raise_for_status()
    result = resp.json()
    
    # Log raw result summary for transparency
    elements = result.get("elements", [])
    logger.info(f"Overpass Reply: {len(elements)} elements found.")
    if elements:
        # Log tags of first 2 elements as sample
        samples = [e.get("tags", {}) for e in elements[:2]]
        logger.info(f"Sample Tags: {samples}")

    _cache_set(query, result)
    return result


def query_infrastructure(lat: float, lng: float, radius_m: int = 500) -> list[dict]:
    query = f"""
[out:json][timeout:10];
(
  node["amenity"~"hospital|school"]["amenity"](around:{radius_m},{lat},{lng});
  node["healthcare"="hospital"](around:{radius_m},{lat},{lng});
  node["highway"~"traffic_signals|junction"](around:{radius_m},{lat},{lng});
  way["highway"~"primary|trunk"](around:{radius_m},{lat},{lng});
);
out center;
"""
    try:
        data = _overpass_query(query)
    except Exception:
        return []

    results = []
    for element in data.get("elements", []):
        tags = element.get("tags", {})
        amenity = tags.get("amenity", "")
        highway = tags.get("highway", "")
        healthcare = tags.get("healthcare", "")

        if amenity == "hospital" or healthcare == "hospital":
            infra_type = "hospital"
        elif amenity == "school":
            infra_type = "school"
        elif highway in ("traffic_signals", "junction"):
            infra_type = "junction"
        elif highway in ("primary", "trunk"):
            infra_type = "arterial"
        else:
            continue

        node_lat = element.get("lat") or element.get("center", {}).get("lat")
        node_lng = element.get("lon") or element.get("center", {}).get("lon")
        if node_lat is None:
            continue

        results.append({"type": infra_type, "lat": node_lat, "lon": node_lng, "tags": tags})

    return results


def query_road_data(lat: float, lng: float, radius_m: int = 100) -> dict:
    """
    Returns road congestion risk (0-1) based on road count and type, 
    plus surface risk and metadata. Radius expanded to 100m for grid reliability.
    """
    query = f"""
[out:json][timeout:10];
way(around:{radius_m},{lat},{lng})["highway"];
out tags;
"""
    # Congestion-aware weights (Base impact by tier)
    highway_impacts = {
        "motorway": 0.9, "trunk": 0.8, "primary": 0.7,
        "secondary": 0.5, "tertiary": 0.3, "unclassified": 0.2,
        "residential": 0.2, "service": 0.1,
    }
    surface_scores = {
        "dirt": 1.0, "gravel": 0.9, "asphalt": 0.5, "concrete": 0.3,
    }

    try:
        data = _overpass_query(query)
    except Exception as e:
        logger.error(f"Overpass Road Data Fetch Failed: {e}")
        return None

    elements = data.get("elements", [])
    num_highways = len(elements)
    
    if not elements:
        return {"road_score": 0.2, "surface_score": 0.4, "road_type": "No Highways Nearby", "surface": "Asphalt"}

    road_impacts, surface_vals = [], []
    road_types, surfaces = [], []
    
    for el in elements:
        tags = el.get("tags", {})
        hw = tags.get("highway", "")
        sf = tags.get("surface", "asphalt")
        if hw in highway_impacts:
            road_impacts.append(highway_impacts[hw])
            road_types.append(hw.capitalize())
        if sf in surface_scores:
            surface_vals.append(surface_scores[sf])
            surfaces.append(sf.capitalize())

    # CONGESTION LOGIC: Base tier impact + Volume penalty
    base_tier_impact = max(road_impacts) if road_impacts else 0.4
    # Every additional highway adds 10% more congestion risk
    volume_bonus = (num_highways - 1) * 0.1 if num_highways > 1 else 0
    final_road_score = min(base_tier_impact + volume_bonus, 1.0)

    return {
        "road_score": final_road_score,
        "surface_score": max(surface_vals) if surface_vals else 0.5,
        "road_type": f"{road_types[0]} (x{num_highways})" if road_types else "Local Road",
        "surface": surfaces[0] if surfaces else "Unknown"
    }


def query_land_use(lat: float, lng: float, radius_m: int = 400) -> dict:
    """
    Scans land-use tags in 400m radius for broader urban context.
    """
    query = f"""
[out:json][timeout:10];
way(around:{radius_m},{lat},{lng})["landuse"];
out tags;
"""
    land_scores = {
        "commercial": 0.9, "industrial": 0.8, "retail": 0.7,
        "residential": 0.5, "grass": 0.2, "forest": 0.1
    }

    try:
        data = _overpass_query(query)
    except Exception as e:
        logger.error(f"Overpass Land Use Fetch Failed: {e}")
        return None

    vals, types = [], []
    for el in data.get("elements", []):
        lu = el.get("tags", {}).get("landuse", "")
        if lu in land_scores:
            vals.append(land_scores[lu])
            types.append(lu.capitalize())

    return {
        "score": sum(vals) / len(vals) if vals else 0.5,
        "type": types[0] if types else "Unknown"
    }
