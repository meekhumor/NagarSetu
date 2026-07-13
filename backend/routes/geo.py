import json
from pathlib import Path
from fastapi import APIRouter
from core.logger import get_logger

logger = get_logger("nagarsetu.geo_routes")
router = APIRouter()

DATA_DIR = Path(__file__).parent.parent / "data"


@router.get("/wards/boundaries")
def ward_boundaries():
    path = DATA_DIR / "mumbai_wards.geojson"
    with open(path) as f:
        data = json.load(f)
    logger.info(f"Ward boundaries served: {len(data.get('features', []))} features")
    return data


@router.get("/wards/offices")
def ward_offices():
    path = DATA_DIR / "mumbai_ward_offices.geojson"
    with open(path) as f:
        data = json.load(f)
    logger.info(f"Ward offices served: {len(data.get('features', []))} features")
    return data
