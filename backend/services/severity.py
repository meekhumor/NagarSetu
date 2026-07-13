import math
from typing import Optional
from services.overpass import query_infrastructure
from services.ward import haversine_km
from core.logger import get_logger

logger = get_logger("nagarsetu.severity")

BASE_SCORES = {"Low": 1.0, "Medium": 2.0, "High": 3.0}

INFRA_WEIGHTS = {
    "hospital": 1.5,
    "school": 1.3,
    "junction": 1.3,
    "arterial": 1.2,
}


def _distance_factor(dist_km: float) -> float:
    meters = dist_km * 1000
    if meters < 100:
        return 1.3
    if meters <= 500:
        return 1.1
    return 1.0


def _tier(score: float) -> str:
    if score >= 4.5:
        return "Critical"
    if score >= 3.0:
        return "High"
    if score >= 1.8:
        return "Standard"
    return "Low"


def compute_severity(
    base_severity: str,
    lat: float,
    lon: float,
    level1: str,
    confirmation_count: int = 0,
    is_monsoon_related: bool = False,
    depth_multiplier: float = 1.0,
    user_description: Optional[str] = None,
) -> dict:
    from services.ai_service import analyze_description_severity

    base = BASE_SCORES.get(base_severity, 1.0)
    xai_steps = [{"label": f"Base ({base_severity})", "value": base}]

    infra_nodes = query_infrastructure(lat, lon, radius_m=500)
    logger.info(f"Severity: {len(infra_nodes)} infra nodes found for ({lat:.4f}, {lon:.4f})")

    best_weight = 1.0
    best_dist_km = float("inf")
    best_label = None
    hospital_count = 0
    school_count = 0

    for node in infra_nodes:
        dist_km = haversine_km(lat, lon, node["lat"], node["lon"])
        weight = INFRA_WEIGHTS.get(node["type"], 1.0)
        if node["type"] == "hospital":
            hospital_count += 1
        if node["type"] == "school":
            school_count += 1
        if dist_km < best_dist_km:
            best_dist_km = dist_km
            best_weight = weight
            best_label = node["type"]

    dist_f = _distance_factor(best_dist_km)
    infra_multiplier = best_weight * dist_f if best_label else 1.0

    score = base * infra_multiplier

    if best_label:
        logger.info(f"Severity: nearest infra={best_label} at {best_dist_km * 1000:.0f}m multiplier={infra_multiplier:.2f}")
        xai_steps.append({
            "label": f"{best_label.title()} {int(best_dist_km * 1000)}m",
            "value": infra_multiplier,
            "multiplier": infra_multiplier,
        })

    # ── Semantic Bonus ──
    if user_description:
        semantic_res = analyze_description_severity(user_description)
        semantic_score = semantic_res.get("semantic_score", 0.0)
        if semantic_score > 0:
            # Multiplier: 1.0 (normal) to 1.3 (extremely urgent)
            semantic_multiplier = 1.0 + (semantic_score * 0.3)
            score *= semantic_multiplier
            xai_steps.append({
                "label": f"Semantic ({semantic_res.get('reason')})",
                "value": semantic_multiplier,
                "multiplier": semantic_multiplier
            })

    density_boost = min(hospital_count * 0.05, 0.3) + min(school_count * 0.05, 0.2)

    if depth_multiplier != 1.0 and level1 == "Pothole":
        score *= depth_multiplier
        xai_steps.append({"label": "Pothole depth", "value": depth_multiplier, "multiplier": depth_multiplier})

    community_bonus = 1.2 if confirmation_count >= 2 else 1.0
    if community_bonus != 1.0:
        score *= community_bonus
        xai_steps.append({"label": f"Community ×{confirmation_count}", "value": community_bonus, "multiplier": community_bonus})

    monsoon_bonus = 1.0
    if is_monsoon_related and level1 in ("Road Damage", "Garbage / Waste"):
        monsoon_bonus = 1.3
        score *= monsoon_bonus
        xai_steps.append({"label": "Monsoon", "value": monsoon_bonus, "multiplier": monsoon_bonus})

    score += density_boost
    if density_boost > 0:
        xai_steps.append({"label": "Density boost", "value": density_boost})

    tier = _tier(score)

    xai_summary = (
        " × ".join(
            f"{s['label']} ({s['value']:.2f})" for s in xai_steps if s.get("multiplier")
        )
        + (f" + density (+{density_boost:.2f})" if density_boost else "")
        + f" = {score:.2f} → {tier}"
    )

    logger.info(f"Severity computed: score={score:.2f} tier={tier} | {xai_summary}")

    return {
        "severity_score": round(score, 2),
        "priority_tier": tier,
        "xai_breakdown": xai_steps,
        "xai_summary": xai_summary,
        "infrastructure_nearby": infra_nodes,
    }
