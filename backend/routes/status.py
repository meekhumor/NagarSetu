"""
PATCH /issues/{id}/status
Admin-only endpoint to manually advance issue status.
Validates allowed transitions and logs a status_event row.
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from db import get_supabase
from services.auth import require_admin
from core.logger import get_logger

logger = get_logger("nagarsetu.status")

router = APIRouter()

# Only forward transitions are allowed; no going back.
VALID_TRANSITIONS: dict[str, list[str]] = {
    "DETECTED":           ["VERIFIED", "ROUTED"],
    "VERIFIED":           ["ROUTED", "BEING_SOLVED"],
    "ROUTED":             ["BEING_SOLVED", "RESOLVED"],
    "BEING_SOLVED":       ["PENDING_VALIDATION", "RESOLVED"],
    "PENDING_VALIDATION": ["RESOLVED", "BEING_SOLVED"],
}


class StatusUpdate(BaseModel):
    status: str


@router.patch("/{issue_id}/status", response_model=dict)
def update_issue_status(
    issue_id: str,
    body: StatusUpdate,
    admin_id: str = Depends(require_admin),
):
    sb = get_supabase()

    # Fetch current issue
    result = sb.table("issues").select("id, status").eq("id", issue_id).maybe_single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Issue not found")

    current_status = result.data["status"]
    new_status = body.status.upper()

    # Validate transition
    allowed = VALID_TRANSITIONS.get(current_status, [])
    if new_status not in allowed:
        raise HTTPException(
            status_code=422,
            detail=f"Cannot transition {current_status} → {new_status}. "
                   f"Allowed next states: {allowed}",
        )

    # Update issue status
    sb.table("issues").update({
        "status":     new_status,
        "updated_at": "now()",
    }).eq("id", issue_id).execute()

    # Log status event
    sb.table("status_events").insert({
        "issue_id":   issue_id,
        "old_status": current_status,
        "new_status": new_status,
        "changed_by": admin_id,
    }).execute()

    logger.info(
        f"Issue {issue_id[:8]} status: {current_status} → {new_status} "
        f"(by admin {admin_id[:8]})"
    )

    return {
        "issue_id":   issue_id,
        "old_status": current_status,
        "new_status": new_status,
    }
