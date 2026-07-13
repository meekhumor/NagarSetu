import json
import math
import os
from pathlib import Path
from typing import Optional

import shapely.geometry as sg

from core.logger import get_logger

logger = get_logger("nagarsetu.ward")

_ward_polygons: Optional[list[dict]] = None

GEOJSON_PATH = Path(__file__).parent.parent / "data" / "mumbai_wards.geojson"
OFFICES_PATH = Path(__file__).parent.parent / "data" / "mumbai_ward_offices.geojson"


def _load_wards():
    global _ward_polygons
    if _ward_polygons is not None:
        return
    with open(GEOJSON_PATH) as f:
        gj = json.load(f)
    _ward_polygons = [
        {
            "ward": feat["properties"].get("NAME", "Unknown"),
            "polygon": sg.shape(feat["geometry"]),
        }
        for feat in gj["features"]
    ]
    logger.info(f"Ward polygons loaded: {len(_ward_polygons)} wards from {GEOJSON_PATH.name}")


def _load_offices() -> dict:
    with open(OFFICES_PATH) as f:
        gj = json.load(f)
    return {
        feat["properties"].get("WARD_NAME", feat["properties"].get("name", "")).strip().upper(): feat["properties"]
        for feat in gj["features"]
    }


def assign_ward(lat: float, lon: float) -> str:
    _load_wards()
    point = sg.Point(lon, lat)
    for entry in _ward_polygons:
        if entry["polygon"].contains(point):
            logger.info(f"Ward assigned: ({lat:.4f}, {lon:.4f}) → {entry['ward']}")
            return entry["ward"]
    logger.warning(f"Ward assignment failed: ({lat:.4f}, {lon:.4f}) outside all ward boundaries → Unknown")
    return "Unknown"


def get_ward_office(ward: str) -> dict:
    offices = _load_offices()
    result = offices.get(ward, {})
    if not result:
        logger.warning(f"No ward office found for ward={ward}")
    return result


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
