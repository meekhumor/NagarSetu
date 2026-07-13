from fastapi import APIRouter
from typing import Optional
from db import get_supabase
from core.logger import get_logger

logger = get_logger("nagarsetu.clusters")

router = APIRouter()


@router.get("")
def get_clusters(ward: Optional[str] = None, min_size: int = 2):
    logger.info(f"Clusters fetch: ward={ward} min_size={min_size}")
    sb = get_supabase()
    q = sb.table("clusters").select("*").gte("issue_count", min_size).neq("cluster_label", -1)
    if ward:
        q = q.eq("ward", ward)
    data = q.execute().data
    logger.info(f"Clusters returned: {len(data)} clusters")
    return data
