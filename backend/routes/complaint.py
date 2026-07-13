from fastapi import APIRouter, HTTPException, Form
from db import get_supabase
from core.logger import get_logger
from services.ai_service import draft_complaint

logger = get_logger("nagarsetu.complaint")

router = APIRouter()

PERSONNEL_MAPPING = {
    "Pothole": "Road Maintenance Engineer (Ward Office)",
    "Road Damage": "Civil Repair & Pavement Team",
    "Garbage / Waste": "SWM Marshall & Cleanliness Supervisor",
    "Drainage": "Hydraulic & Sewerage Management Dept",
    # Level 2 Special Mappings
    "Illegal Parking Issues": "Traffic Police & Ward Marshall Team",
    "Flooded Road": "Disaster Management & Storm Water Drain Team",
}

@router.post("/{issue_id}/complaint")
def generate_complaint(issue_id: str):
    sb = get_supabase()
    result = sb.table("issues").select("*").eq("id", issue_id).maybe_single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Issue not found")
    
    issue = result.data
    logger.info(f"Generating AI complaint for issue {str(issue_id)[:8]}")
    
    try:
        complaint_data = draft_complaint(issue)
        
        # Persist to DB
        sb.table("issues").update({
            "complaint_json": complaint_data,
            "status": "ROUTED", 
            "updated_at": "now()"
        }).eq("id", issue_id).execute()
        
        return complaint_data
    except Exception as e:
        logger.error(f"Complaint generation failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate AI complaint")

@router.post("/{issue_id}/dispatch")
def dispatch_personnel(issue_id: str):
    sb = get_supabase()
    result = sb.table("issues").select("*").eq("id", issue_id).maybe_single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Issue not found")

    issue = result.data
    logger.info(f"Dispatching personnel for issue {str(issue_id)[:8]} context={issue.get('level2') or issue.get('level1')}")

    # Check level2 first for specialized routing, then fall back to level1
    personnel = PERSONNEL_MAPPING.get(issue.get("level2")) or PERSONNEL_MAPPING.get(issue.get("level1"), "General Ward Maintenance Team")

    # Mobilizing team moves status beyond just 'ROUTED' to 'BEING_SOLVED'
    sb.table("issues").update({
        "status": "BEING_SOLVED",
        "updated_at": "now()",
    }).eq("id", issue_id).execute()

    sb.table("status_events").insert({
        "issue_id":   issue_id,
        "old_status": issue.get("status"),
        "new_status": "BEING_SOLVED",
    }).execute()

    return {"issue_id": issue_id, "status": "BEING_SOLVED", "dispatched_to": personnel}

@router.post("/{issue_id}/budget")
def set_budget(issue_id: str, budget: float = Form(...)):
    sb = get_supabase()
    logger.info(f"Allocating budget ₹{budget} to issue {str(issue_id)[:8]}")

    result = sb.table("issues").update({
        "budget_allocated": budget,
        "updated_at": "now()",
    }).eq("id", issue_id).execute()

    if not result.data:
        raise HTTPException(status_code=404, detail="Issue not found")

    return {"issue_id": issue_id, "budget": budget}
