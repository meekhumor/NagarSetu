import numpy as np
from sklearn.cluster import DBSCAN
from db import get_supabase
from core.logger import get_logger

logger = get_logger("nagarsetu.clustering")

EPS_DEG = 0.0005
MIN_SAMPLES = 2


def run_dbscan(issues: list[dict]):
    open_issues = [i for i in issues if i.get("lat") and i.get("lon")]
    logger.info(f"DBSCAN: {len(open_issues)} geo-located issues from {len(issues)} total")

    if len(open_issues) < MIN_SAMPLES:
        logger.info("DBSCAN: not enough points to cluster, skipping")
        return

    coords = np.array([[i["lat"], i["lon"]] for i in open_issues])

    db = DBSCAN(eps=EPS_DEG, min_samples=MIN_SAMPLES, metric="euclidean").fit(coords)
    labels = db.labels_

    noise_count = int((labels == -1).sum())
    cluster_count = len(set(labels)) - (1 if -1 in labels else 0)
    logger.info(f"DBSCAN: found {cluster_count} clusters, {noise_count} noise points")

    cluster_map: dict[int, list[dict]] = {}
    for idx, label in enumerate(labels):
        if label == -1:
            continue
        cluster_map.setdefault(int(label), []).append(open_issues[idx])

    sb = get_supabase()
    sb.table("clusters").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()

    rows = []
    for label, members in cluster_map.items():
        lats = [m["lat"] for m in members]
        lons = [m["lon"] for m in members]
        scores = [m.get("severity_score") or 0.0 for m in members]
        types = [m.get("level1") or "" for m in members]
        dominant = max(set(types), key=types.count)

        rows.append({
            "cluster_label": label,
            "centroid_lat": round(sum(lats) / len(lats), 6),
            "centroid_lon": round(sum(lons) / len(lons), 6),
            "issue_count": len(members),
            "dominant_type": dominant,
            "aggregate_score": round(sum(scores) / len(scores), 2),
            "computed_at": "now()",
        })

    if rows:
        sb.table("clusters").insert(rows).execute()
        logger.info(f"DBSCAN: wrote {len(rows)} cluster rows to DB")
