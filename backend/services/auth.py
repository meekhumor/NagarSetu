from typing import Tuple, Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase import create_client, Client
from db import get_supabase
from config import settings
from core.logger import get_logger

logger = get_logger("nagarsetu.auth")

security = HTTPBearer()

_anon_client: Optional[Client] = None


def get_anon_supabase() -> Client:
    global _anon_client
    if _anon_client is None:
        _anon_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)
    return _anon_client


def _verify_jwt(token: str) -> Tuple[str, str]:
    sb = get_supabase()
    try:
        user_response = sb.auth.get_user(jwt=token)
        if not user_response or not user_response.user:
            raise ValueError("No user returned for token")
        user = user_response.user
        role = (user.user_metadata or {}).get("role", "citizen")
        return str(user.id), role
    except Exception as exc:
        logger.warning(f"JWT verification failed: {exc}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> str:
    user_id, _ = _verify_jwt(credentials.credentials)
    return user_id


def get_current_user_with_role(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> Tuple[str, str]:
    return _verify_jwt(credentials.credentials)


def require_admin(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> str:
    user_id, role = _verify_jwt(credentials.credentials)
    if role != "bmc_admin":
        logger.warning(f"Forbidden: user {user_id[:8]} attempted admin action with role={role}")
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="BMC admin access required")
    return user_id
