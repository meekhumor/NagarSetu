import re
from fastapi import APIRouter, HTTPException, status, Depends
from pydantic import BaseModel

from services.auth import get_anon_supabase, get_current_user
from db import get_supabase
from models import ProfileUpdate, ProfileOut
from core.logger import get_logger

logger = get_logger("nagarsetu.auth_routes")

router = APIRouter()

INDIAN_PHONE_RE = re.compile(r'^\+91[6-9]\d{9}$')


def _validate_indian_phone(phone: str) -> str:
    cleaned = phone.strip()
    if not INDIAN_PHONE_RE.match(cleaned):
        logger.warning(f"Invalid phone format rejected: '{cleaned[:6]}***'")
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Phone must be a valid Indian mobile number in E.164 format, e.g. +919876543210",
        )
    return cleaned


class OTPSendRequest(BaseModel):
    phone: str


class OTPVerifyRequest(BaseModel):
    phone: str
    token: str


class AdminLoginRequest(BaseModel):
    email: str
    password: str


@router.post("/otp/send", status_code=200)
def send_otp(body: OTPSendRequest):
    phone = _validate_indian_phone(body.phone)
    masked = f"{phone[:3]}{'*' * 7}{phone[-3:]}"

    sb = get_anon_supabase()
    try:
        sb.auth.sign_in_with_otp({"phone": phone})
        logger.info(f"SMS OTP dispatched → {masked}")
        return {"message": "OTP sent to your phone number."}
    except Exception as exc:
        err_str = str(exc)
        logger.error(f"OTP dispatch failed for {masked} | supabase error: {err_str}")

        if "Unsupported phone provider" in err_str:
            detail = "SMS provider not configured — Twilio not enabled in Supabase yet."
        elif "rate limit" in err_str.lower():
            detail = "Too many OTP requests. Please wait before trying again."
        elif "invalid" in err_str.lower():
            detail = "Invalid phone number. Use a valid Indian mobile number."
        else:
            detail = f"Failed to send OTP: {err_str}"

        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


@router.post("/otp/verify", status_code=200)
def verify_otp(body: OTPVerifyRequest):
    phone = _validate_indian_phone(body.phone)
    masked = f"{phone[:3]}{'*' * 7}{phone[-3:]}"

    if not body.token or len(body.token.strip()) < 4:
        logger.warning(f"OTP verify rejected — blank/short token for {masked}")
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid OTP token.")

    sb = get_anon_supabase()
    try:
        response = sb.auth.verify_otp({
            "phone": phone,
            "token": body.token.strip(),
            "type": "sms",
        })
        if not response.session:
            logger.warning(f"OTP verify returned no session for {masked}")
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired OTP.")

        user = response.user
        logger.info(f"Citizen authenticated → uid={str(user.id)[:8]}*** phone={masked}")
        return {
            "access_token": response.session.access_token,
            "refresh_token": response.session.refresh_token,
            "user_id": str(user.id),
            "role": "citizen",
        }
    except HTTPException:
        raise
    except Exception as exc:
        err_str = str(exc)
        logger.warning(f"OTP verification failed for {masked} | error: {err_str}")

        if "expired" in err_str.lower() or "invalid" in err_str.lower():
            detail = "OTP is invalid or has expired. Request a new one."
        else:
            detail = "Verification failed. Please try again."

        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail)


@router.post("/admin/login", status_code=200)
def admin_login(body: AdminLoginRequest):
    masked_email = f"{body.email[:3]}***@{body.email.split('@')[-1]}" if '@' in body.email else "***"

    sb = get_anon_supabase()
    try:
        response = sb.auth.sign_in_with_password({
            "email": body.email,
            "password": body.password,
        })
        if not response.session:
            logger.warning(f"Admin login returned no session for {masked_email}")
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

        user = response.user
        role = (user.user_metadata or {}).get("role", "citizen")

        if role != "bmc_admin":
            logger.warning(f"Non-admin login blocked → {masked_email} has role='{role}'")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account does not have BMC admin privileges.",
            )

        ward = (user.user_metadata or {}).get("ward")
        logger.info(f"BMC admin authenticated → uid={str(user.id)[:8]}*** email={masked_email} ward={ward}")
        return {
            "access_token": response.session.access_token,
            "refresh_token": response.session.refresh_token,
            "user_id": str(user.id),
            "role": "bmc_admin",
            "ward": ward,
        }
    except HTTPException:
        raise
    except Exception as exc:
        err_str = str(exc)
        logger.warning(f"Admin login failed for {masked_email} | error: {err_str}")

        if "invalid" in err_str.lower() or "credentials" in err_str.lower():
            detail = "Invalid email or password."
        elif "email not confirmed" in err_str.lower():
            detail = "Email not confirmed. Confirm your email in Supabase first."
        else:
            detail = "Login failed. Please try again."

        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail)


@router.get("/profile", response_model=ProfileOut)
def get_my_profile(user_id: str = Depends(get_current_user)):
    sb = get_supabase()
    result = sb.table("profiles").select("*").eq("id", user_id).maybe_single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Profile not found")
    return result.data


@router.patch("/profile", response_model=ProfileOut)
def update_my_profile(body: ProfileUpdate, user_id: str = Depends(get_current_user)):
    sb = get_supabase()
    update_data = body.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")

    update_data["updated_at"] = "now()"
    result = sb.table("profiles").update(update_data).eq("id", user_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Profile not found or update failed")

    logger.info(f"Profile updated for user {user_id[:8]}")
    return result.data[0]
