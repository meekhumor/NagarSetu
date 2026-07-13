import httpx
import os
from typing import Dict, Any, Optional
from core.logger import get_logger
from db import get_supabase

logger = get_logger("nagarsetu.whatsapp")

# In-memory state store (phone_number -> state_dict)
# In production, this should be Redis or a DB table.
SESSIONS: Dict[str, Dict[str, Any]] = {}

class WhatsAppSessionManager:
    @staticmethod
    def get_session(phone: str) -> Dict[str, Any]:
        if phone not in SESSIONS:
            SESSIONS[phone] = {
                "step": "START",
                "image_url": None,
                "image_bytes": None,
                "description": None,
                "lat": None,
                "lon": None
            }
        return SESSIONS[phone]

    @staticmethod
    def clear_session(phone: str):
        if phone in SESSIONS:
            del SESSIONS[phone]

    @staticmethod
    async def download_media(url: str) -> bytes:
        from config import settings
        
        auth = None
        sid = settings.TWILIO_ACCOUNT_SID
        token = settings.TWILIO_AUTH_TOKEN
        
        logger.info(f"DEBUG: TWILIO_ACCOUNT_SID loaded? {'Yes' if sid else 'No'}")
        
        if sid and token:
            auth = (sid, token)
            logger.info(f"Downloading media with Basic Auth for SID: {sid[:8]}...")
        else:
            logger.warning("Twilio credentials missing in settings! Check .env and config.py.")

        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(url, follow_redirects=True, auth=auth)
            resp.raise_for_status()
            return resp.content

    @classmethod
    async def process_message(
        cls, 
        phone: str, 
        body: str, 
        media_url: Optional[str] = None,
        lat: Optional[float] = None,
        lon: Optional[float] = None
    ) -> str:
        session = cls.get_session(phone)
        step = session["step"]

        # 1. Greeting / Start
        if step == "START":
            session["step"] = "AWAITING_IMAGE"
            return "Welcome to NagarSetu BMC! 📱\n\nPlease send a *photo* of the road issue (pothole, garbage, etc.) to start your report."

        # 2. Image Handling
        if step == "AWAITING_IMAGE":
            if media_url:
                try:
                    session["image_url"] = media_url
                    session["image_bytes"] = await cls.download_media(media_url)
                    session["step"] = "AWAITING_DESC_LOC"
                    return "📸 Photo received! \n\nNext, please *share your location* (using WhatsApp Location Share) and provide a *brief description* of the problem."
                except Exception as e:
                    import traceback
                    logger.error(f"Media download failed: {str(e)}\n{traceback.format_exc()}")
                    return f"Sorry, I couldn't process that image (Error: {type(e).__name__}). Please try uploading it again."
            else:
                return "I'm waiting for a photo. Please upload an image of the issue to proceed."

        # 3. Description & Location Handling
        if step == "AWAITING_DESC_LOC":
            if lat and lon:
                session["lat"] = lat
                session["lon"] = lon
            
            if body and body.strip():
                # Avoid capturing 'Location' if it's part of the location share payload
                if body.lower() not in ["location", "current location"]:
                    session["description"] = body.strip()

            # Check if we have everything
            if session["lat"] and session["lon"] and session["description"]:
                return await cls.finalize_report(phone, session)
            
            # Missing parts
            if not session["lat"]:
                return "Got the description! Now please *share your location* so we can pin this report."
            if not session["description"]:
                return "Got the location! Now please send a *short description* of the issue."

        return "I didn't quite catch that. Please send a photo, location, or description to complete your report."

    @staticmethod
    async def finalize_report(phone: str, session: Dict[str, Any]) -> str:
        try:
            from services.issue_service import create_issue_pipeline
            
            # 1. Run the unified pipeline
            result = await create_issue_pipeline(
                image_bytes=session["image_bytes"],
                description=session["description"],
                user_id=f"wa:{phone}",
                device_lat=session["lat"],
                device_lon=session["lon"]
            )

            if result.get("duplicate"):
                WhatsAppSessionManager.clear_session(phone)
                return (
                    f"📍 *Similar Issue Found!*\n\n"
                    f"We've already detected a similar report in this area (ID: {result['duplicate_of'][:8]}).\n"
                    f"Your input has been added as a verification for that ticket.\n\n"
                    f"Thank you for your vigilance! ✅"
                )

            WhatsAppSessionManager.clear_session(phone)
            
            return (
                f"✅ *Ticket Generated Successfully!*\n\n"
                f"*ID:* {result['id'][:8]}\n"
                f"*Type:* {result['level1']} ({result.get('level2', 'General')})\n"
                f"*Priority:* {result.get('priority_tier', 'Standard')}\n\n"
                f"Thank you for helping BMC keep Mumbai clean! 🏛️"
            )
            
        except Exception as e:
            logger.error(f"Failed to finalize WhatsApp report: {e}")
            return "Something went wrong while generating your ticket. Our team has been notified. Please try again later."
