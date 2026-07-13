from db import get_supabase
from typing import Optional
from core.logger import get_logger

logger = get_logger("nagarsetu.gamification")

POINTS_MAP = {
    "issue_submit": 10,
    "critical_bonus": 20,
    "confirm": 5,
    "resolve_upload": 15,
    "resolve_verified": 10,
    "resolve_community": 5,
    "admin_resolve_critical": 30,
    "admin_resolve_high": 20,
    "admin_resolve_standard": 10,
    "admin_first_response": 10,
    "admin_clear_ward": 50,
}

BADGE_CRITERIA: list[dict] = [
    {"key": "first_responder", "label": "🔍 First Responder", "check": "first_report"},
    {"key": "critical_spotter", "label": "⚠️ Critical Spotter", "check": "critical_issue"},
    {"key": "community_pillar", "label": "👥 Community Pillar", "check": "confirmations_10"},
    {"key": "fix_verified", "label": "✅ Fix Verified", "check": "resolutions_5"},
    {"key": "ward_guardian", "label": "🏙️ Ward Guardian", "check": "ward_issues_10"},
    {"key": "monsoon_hero", "label": "🌧️ Monsoon Hero", "check": "monsoon_report"},
]


def award_points(user_id: str, action: str, issue_id: Optional[str] = None) -> tuple[int, list[str]]:
    sb = get_supabase()
    points = POINTS_MAP.get(action, 0)
    if points == 0:
        logger.debug(f"award_points: unknown action={action} for user {user_id[:8]}, skipping")
        return 0, []

    sb.table("point_events").insert({
        "user_id": user_id,
        "action": action,
        "points": points,
        "issue_id": issue_id,
    }).execute()

    logger.info(f"Points awarded: user={user_id[:8]} action={action} points={points} issue={str(issue_id)[:8] if issue_id else 'n/a'}")

    new_badges = check_badges(user_id, action, issue_id)
    return points, new_badges


def check_badges(user_id: str, action: str, issue_id: Optional[str] = None) -> list[str]:
    sb = get_supabase()

    existing = sb.table("badges").select("badge_key").eq("user_id", user_id).execute()
    already_unlocked = {b["badge_key"] for b in existing.data}

    events = sb.table("point_events").select("action, issue_id").eq("user_id", user_id).execute()
    actions = [e["action"] for e in events.data]

    new_badges = []

    if "first_responder" not in already_unlocked:
        if actions.count("issue_submit") == 1:
            new_badges.append("first_responder")

    if "critical_spotter" not in already_unlocked and action == "critical_bonus":
        new_badges.append("critical_spotter")

    if "community_pillar" not in already_unlocked:
        if actions.count("confirm") >= 10:
            new_badges.append("community_pillar")

    if "fix_verified" not in already_unlocked:
        if actions.count("resolve_verified") >= 5:
            new_badges.append("fix_verified")

    if "monsoon_hero" not in already_unlocked and action == "issue_submit" and issue_id:
        issue = sb.table("issues").select("level1, is_monsoon_related").eq("id", issue_id).maybe_single().execute()
        if issue.data and issue.data.get("is_monsoon_related"):
            new_badges.append("monsoon_hero")

    if "ward_guardian" not in already_unlocked and action == "issue_submit" and issue_id:
        iss = sb.table("issues").select("ward").eq("id", issue_id).maybe_single().execute()
        if iss.data and iss.data.get("ward"):
            ward = iss.data["ward"]
            ward_count = (
                sb.table("issues")
                .select("id", count="exact")
                .eq("user_id", user_id)
                .eq("ward", ward)
                .execute()
            )
            if (ward_count.count or 0) >= 10:
                new_badges.append("ward_guardian")
                logger.info(f"ward_guardian: user={user_id[:8]} ward={ward} count={ward_count.count}")

    for badge_key in new_badges:
        if badge_key not in already_unlocked:
            sb.table("badges").insert({"user_id": user_id, "badge_key": badge_key}).execute()
            logger.info(f"Badge unlocked: user={user_id[:8]} badge={badge_key}")

    return new_badges
