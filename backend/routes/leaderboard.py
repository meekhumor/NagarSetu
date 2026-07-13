from fastapi import APIRouter
from db import get_supabase
from core.logger import get_logger

logger = get_logger("nagarsetu.leaderboard")

router = APIRouter()


@router.get("/leaderboard")
def get_leaderboard(persona: str = "citizen", limit: int = 10):
    logger.info(f"Leaderboard fetch: persona={persona} limit={limit}")
    sb = get_supabase()
    events = sb.table("point_events").select("user_id, points").execute()

    totals: dict[str, int] = {}
    for ev in events.data:
        sid = ev["user_id"]
        totals[sid] = totals.get(sid, 0) + ev["points"]

    ranked = sorted(totals.items(), key=lambda x: x[1], reverse=True)[:limit]

    badges_resp = sb.table("badges").select("user_id, badge_key").execute()
    badge_map: dict[str, list[str]] = {}
    for b in badges_resp.data:
        badge_map.setdefault(b["user_id"], []).append(b["badge_key"])

    result = []
    for rank, (sid, pts) in enumerate(ranked, start=1):
        result.append({
            "rank": rank,
            "user_id": sid,
            "display_name": f"Citizen#{sid[:4].upper()}",
            "total_points": pts,
            "top_badges": badge_map.get(sid, [])[:3],
        })
    logger.info(f"Leaderboard returned {len(result)} entries")
    return result


@router.get("/users/{user_id}/stats")
def get_user_stats(user_id: str):
    logger.info(f"Stats fetch for user {user_id[:8]}")
    sb = get_supabase()

    events = sb.table("point_events").select("points, action").eq("user_id", user_id).execute()
    total_points = sum(e["points"] for e in events.data)
    issues_submitted = sum(1 for e in events.data if e["action"] == "issue_submit")
    confirmations = sum(1 for e in events.data if e["action"] == "confirm")
    resolutions = sum(1 for e in events.data if e["action"] == "resolve_verified")

    all_points = sb.table("point_events").select("user_id, points").execute()
    totals: dict[str, int] = {}
    for ev in all_points.data:
        sid = ev["user_id"]
        totals[sid] = totals.get(sid, 0) + ev["points"]
    ranked = sorted(totals.values(), reverse=True)
    rank = ranked.index(total_points) + 1 if total_points in ranked else len(ranked) + 1

    badges = sb.table("badges").select("*").eq("user_id", user_id).execute()

    logger.info(f"User {user_id[:8]}: {total_points} pts, rank #{rank}, {len(badges.data)} badges")
    return {
        "user_id": user_id,
        "total_points": total_points,
        "rank": rank,
        "badges": badges.data,
        "issues_submitted": issues_submitted,
        "confirmations": confirmations,
        "resolutions": resolutions,
    }
