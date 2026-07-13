import uuid
from fastapi import APIRouter, File, Form, UploadFile, HTTPException, Depends
from db import get_supabase
from models import ResolveOut
from services.storage import upload_image
from services.ai_service import verify_resolution
from services.gamification import award_points
from services.ward import haversine_km
from services.auth import get_current_user
from services.location import resolve_location
from core.logger import get_logger

logger = get_logger("nagarsetu.resolve")

router = APIRouter()

GPS_THRESHOLD_KM = 0.1


@router.post("/{issue_id}/resolve", response_model=ResolveOut)
async def resolve_issue(
    issue_id: str,
    image: UploadFile = File(...),
    device_lat: float = Form(None),
    device_lon: float = Form(None),
    user_id: str = Depends(get_current_user),
):
    sb = get_supabase()
    result = sb.table("issues").select("*").eq("id", issue_id).maybe_single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Issue not found")

    issue = result.data
    image_bytes = await image.read()
    logger.info(f"Resolution upload for issue {str(issue_id)[:8]} by user {str(user_id)[:8]}")

    try:
        lat, lon, _ = resolve_location(image_bytes, device_lat, device_lon)
    except ValueError:
        lat, lon = None, None

    profile_res = sb.table("profiles").select("role").eq("id", user_id).maybe_single().execute()
    is_admin = profile_res.data.get("role") == "bmc_admin" if profile_res.data else False

    if not is_admin and issue["lat"] and issue["lon"] and lat and lon:
        dist_km = haversine_km(lat, lon, issue["lat"], issue["lon"])
        logger.info(f"GPS check: resolution photo is {dist_km * 1000:.0f}m from issue {str(issue_id)[:8]}")
        if dist_km > GPS_THRESHOLD_KM:
            logger.warning(f"GPS mismatch: {dist_km * 1000:.0f}m > 100m threshold for issue {str(issue_id)[:8]}")
            raise HTTPException(
                status_code=400,
                detail=f"You must be within 100m of the reported issue. You are {dist_km * 1000:.0f}m away.",
            )

    res_key = f"resolutions/{issue_id}/{uuid.uuid4()}.jpg"
    resolution_url = upload_image(image_bytes, res_key, content_type=image.content_type or "image/jpeg")

    issue_description = f"{issue.get('level1')} — {issue.get('level2')} in ward {issue.get('ward')}. Severity: {issue.get('priority_tier')}."
    verdict_data = verify_resolution(issue_description, image_bytes)

    verdict = verdict_data.get("verdict", "uncertain")
    ai_reason = verdict_data.get("reason", "")
    logger.info(f"AI resolution verdict for {str(issue_id)[:8]}: {verdict} — {ai_reason[:60]}")

    new_status = "RESOLVED" if verdict == "resolved" else "PENDING_VALIDATION"

    sb.table("issues").update({
        "resolution_url": resolution_url,
        "status": new_status,
        "updated_at": "now()",
    }).eq("id", issue_id).execute()

    # PIPELINE TRIGGER: Update heatmap
    if issue.get("lat") and issue.get("lon"):
        try:
            from services.heatmap import update_heatmap_cell
            update_heatmap_cell(issue["lat"], issue["lon"])
        except Exception as exc:
            logger.warning(f"Heatmap update failed after resolution: {exc}")

    sb.table("status_events").insert({
        "issue_id": issue_id,
        "old_status": issue.get("status"),
        "new_status": new_status,
        "changed_by": user_id,
    }).execute()

    logger.info(f"Issue {str(issue_id)[:8]} status → {new_status}")

    points_earned, badges = award_points(user_id, "resolve_upload", issue_id)
    if verdict == "resolved":
        bonus_pts, bonus_badges = award_points(user_id, "resolve_verified", issue_id)
        points_earned += bonus_pts
        badges += bonus_badges

    return ResolveOut(
        verdict=verdict,
        ai_reason=ai_reason,
        new_status=new_status,
        points_earned=points_earned,
        badges_unlocked=badges,
    )
