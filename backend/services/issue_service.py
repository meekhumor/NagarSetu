import uuid
from datetime import datetime
from typing import Optional, Dict, Any
import re
from core.logger import setup_logger
from db import get_supabase
from services.storage import upload_image
from services.classifier import predict as local_predict
from services.ai_service import classify_image
from services.ward import assign_ward
from services.severity import compute_severity
from services.dedup import check_duplicate, merge_duplicate
from services.gamification import award_points
from services.location import resolve_location

logger = setup_logger("nagarsetu.issue_service")

async def create_issue_pipeline(
    image_bytes: bytes,
    description: Optional[str] = None,
    user_id: str = "anonymous",
    device_lat: Optional[float] = None,
    device_lon: Optional[float] = None,
    manual_lat: Optional[float] = None,
    manual_lon: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Unified pipeline for creating an issue from any source (Web, WhatsApp, API).
    Handles storage, AI classification, location resolution, and DB insertion.
    """
    sb = get_supabase()
    final_user_id = user_id
    
    # 0. Resolve User (Bypass Foreign Key Constraint)
    try:
        # If it's a WhatsApp ID or anonymous, we need to map it to a valid UUID
        if user_id == "anonymous" or user_id.startswith("wa:"):
            # Clean phone number (remove 'wa:' and any non-digits for searching)
            if user_id.startswith("wa:"):
                raw_phone = user_id.replace("wa:", "")
                # We search by suffix to handle +91 vs 91 vs no prefix
                clean_phone = re.sub(r'\D', '', raw_phone)[-10:] 
                
                # 1. Search existing profiles by phone suffix
                logger.info(f"Looking up profile for phone suffix: {clean_phone}")
                res = sb.table("profiles").select("id").ilike("phone", f"%{clean_phone}%").execute()
                
                if res.data:
                    final_user_id = res.data[0]["id"]
                    logger.info(f"Resolved existing user {final_user_id[-8:]} for phone {clean_phone}")
                else:
                    # 2. Not found in profiles, try stable UUID as fallback
                    # This will fail if DB has a strict FK to auth.users and user isn't in auth.users
                    stable_uuid = str(uuid.uuid5(uuid.NAMESPACE_DNS, f"nagarsetu:{user_id}"))
                    
                    # 3. Create a fallback profile if it doesn't exist
                    logger.info(f"Creating new profile for unknown user: {user_id}")
                    try:
                        sb.table("profiles").upsert({
                            "id": stable_uuid,
                            "phone": raw_phone,
                            "role": "citizen",
                            "display_name": f"Citizen {user_id[-4:]}"
                        }, on_conflict="id").execute()
                        final_user_id = stable_uuid
                    except Exception as e:
                        logger.warning(f"Profile creation failed (possibly missing auth user): {e}")
                        final_user_id = stable_uuid
            else:
                # Anonymous handling
                final_user_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, "nagarsetu:anonymous"))
                # Ensure anonymous profile exists
                try:
                    sb.table("profiles").upsert({"id": final_user_id, "role": "citizen", "display_name": "Anonymous Citizen"}, on_conflict="id").execute()
                except: pass

    except Exception as e:
        logger.error(f"Error resolving user: {e}")
        # Final fallback to something that looks like a UUID
        if final_user_id == user_id:
            final_user_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, f"nagarsetu:{user_id}"))

    issue_id = str(uuid.uuid4())
    logger.info(f"Processing issue pipeline: {issue_id} for user {final_user_id[-8:]}")
    
    # 1. Image Storage
    s3_key = f"uploads/{issue_id}.jpg"
    upload_image(image_bytes, s3_key, content_type="image/jpeg")

    # 2. Classification
    local_result = local_predict(image_bytes)
    local_confidence = local_result["confidence"]

    if local_confidence >= 0.85 and local_result.get("level1"):
        class_data = local_result
        classifier_source = "local"
    else:
        class_data = classify_image(image_bytes, user_description=description)
        classifier_source = "llm"

    # 3. Location Resolution
    try:
        lat, lon, location_source = resolve_location(
            image_bytes, device_lat, device_lon, manual_lat, manual_lon
        )
    except ValueError:
        lat, lon, location_source = None, None, "unknown"

    # 4. Ward & Severity
    ward = assign_ward(lat, lon) if lat and lon else "Unknown"
    severity_data = {}
    if lat and lon and class_data.get("base_severity"):
        severity_data = compute_severity(
            base_severity=class_data["base_severity"],
            lat=lat,
            lon=lon,
            level1=class_data.get("level1", ""),
            is_monsoon_related=class_data.get("is_monsoon_related", False),
            user_description=description,
        )

    # 5. Deduplication
    if lat and lon and class_data.get("level1"):
        duplicate = check_duplicate(lat, lon, class_data["level1"])
        if duplicate:
            merge_result = merge_duplicate(duplicate["id"], final_user_id)
            # Recompute severity for duplicate
            award_points(final_user_id, "confirm", duplicate["id"])
            return {
                "duplicate": True,
                "duplicate_of": duplicate["id"],
                "confirmation_count": merge_result["confirmation_count"]
            }

    # 6. Database Insertion
    now = datetime.utcnow().isoformat()
    row = {
        "id":                  issue_id,
        "user_id":             final_user_id,
        "image_url":           s3_key,
        "lat":                 lat,
        "lon":                 lon,
        "location_source":     location_source,
        "ward":                ward,
        "level1":              class_data.get("level1"),
        "level2":              class_data.get("level2"),
        "confidence":          class_data.get("confidence"),
        "local_confidence":    local_confidence,
        "classifier_source":   classifier_source,
        "base_severity":       class_data.get("base_severity"),
        "severity_score":      severity_data.get("severity_score"),
        "priority_tier":       severity_data.get("priority_tier"),
        "xai_breakdown":       severity_data.get("xai_breakdown"),
        "user_description":    description,
        "ai_description":      class_data.get("description"),
        "status":              "DETECTED",
        "confirmation_count":  0,
        "created_at":          now,
        "updated_at":          now,
    }
    
    # Execute the insertion
    try:
        sb.table("issues").insert(row).execute()
    except Exception as e:
        logger.error(f"Database insertion failed for issue {issue_id}: {e}")
        raise

    # 7. Auto-Verification (if GPS present)
    if lat and lon:
        sb.table("issues").update({"status": "VERIFIED"}).eq("id", issue_id).execute()
        row["status"] = "VERIFIED"
        # Trigger heatmap update
        try:
            from services.heatmap import update_heatmap_cell
            update_heatmap_cell(lat, lon)
        except: pass

    # 8. Gamification
    try:
        points_earned, badges = award_points(final_user_id, "issue_submit", issue_id)
    except Exception as e:
        logger.warning(f"Gamification award failed: {e}")
        points_earned, badges = 0, []
    
    return {**row, "points_earned": points_earned, "badges_unlocked": badges}
