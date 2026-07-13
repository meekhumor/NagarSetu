import uuid
import io
from datetime import datetime
from fastapi import APIRouter, File, Form, UploadFile, HTTPException, BackgroundTasks, Depends
from typing import Optional
from fastapi.responses import StreamingResponse

from db import get_supabase
from models import IssueOut
from services.storage import upload_image
from services.classifier import predict as local_predict
from services.ai_service import classify_image
from services.ward import assign_ward, get_ward_office
from services.severity import compute_severity
from services.dedup import check_duplicate, merge_duplicate
from services.gamification import award_points
from services.clustering import run_dbscan
from services.heatmap import update_heatmap_cell
from services.auth import get_current_user
from services.location import resolve_location
from core.logger import setup_logger

logger = setup_logger("nagarsetu.issues")

router = APIRouter()


@router.post("", response_model=dict)
async def create_issue(
    background_tasks: BackgroundTasks,
    image: UploadFile = File(...),
    device_lat: Optional[float] = Form(None),
    device_lon: Optional[float] = Form(None),
    manual_lat: Optional[float] = Form(None),   # LOC-01: manual pin-drop override
    manual_lon: Optional[float] = Form(None),   # LOC-01: manual pin-drop override
    description: Optional[str] = Form(None),
    user_id: str = Depends(get_current_user)
):
    image_bytes = await image.read()
    
    from services.issue_service import create_issue_pipeline
    
    # Run the unified pipeline
    result = await create_issue_pipeline(
        image_bytes=image_bytes,
        description=description,
        user_id=user_id,
        device_lat=device_lat,
        device_lon=device_lon,
        manual_lat=manual_lat,
        manual_lon=manual_lon
    )

    if result.get("duplicate"):
        return {
            "duplicate": True,
            "duplicate_of": result["duplicate_of"],
            "confirmation_count": result["confirmation_count"],
            "points_earned": 5, # Fallback
            "badges_unlocked": []
        }

    # Pipeline Trigger: Update heatmap
    if result.get("lat") and result.get("lon"):
        background_tasks.add_task(_recluster)

    from services.storage import generate_presigned_url
    if result.get("image_url") and result["image_url"].startswith("uploads/"):
        result["image_url"] = generate_presigned_url(result["image_url"])

    return result


async def _recluster():
    sb = get_supabase()
    issues = sb.table("issues").select("id, lat, lon, level1, severity_score").neq("status", "RESOLVED").execute()
    run_dbscan(issues.data)


@router.get("", response_model=list)
def list_issues(
    ward: Optional[str] = None,
    level1: Optional[str] = None,
    status: Optional[str] = None,
    min_tier: Optional[str] = None,
    user_id: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
):
    sb = get_supabase()
    q = sb.table("issues").select("*")
    if ward:
        q = q.eq("ward", ward)
    if level1:
        q = q.eq("level1", level1)
    if status:
        q = q.eq("status", status)
    if user_id:
        q = q.eq("user_id", user_id)
    if min_tier:
        tier_order = ["Low", "Standard", "High", "Critical"]
        allowed = tier_order[tier_order.index(min_tier):]
        q = q.in_("priority_tier", allowed)
    q = q.order("created_at", desc=True).range(offset, offset + limit - 1)
    results = q.execute().data
    
    from services.storage import generate_presigned_url
    for r in results:
        if r.get("image_url") and r["image_url"].startswith("uploads/"):
            r["image_url"] = generate_presigned_url(r["image_url"])
        elif r.get("image_url") and "s3.amazonaws.com" in r["image_url"]:
            key = r["image_url"].split(".amazonaws.com/")[-1]
            r["image_url"] = generate_presigned_url(key)
            
    return results


@router.get("/{issue_id}/events")
async def issue_events(issue_id: str):
    sb = get_supabase()

    async def event_stream():
        events = (
            sb.table("status_events")
            .select("*")
            .eq("issue_id", issue_id)
            .order("created_at")
            .execute()
        )
        for ev in events.data:
            yield f"data: {ev}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
