from fastapi import APIRouter, Request, Form, Response
from typing import Optional
from services.whatsapp_service import WhatsAppSessionManager
from core.logger import get_logger

logger = get_logger("nagarsetu.whatsapp_route")

router = APIRouter()

@router.post("/webhook")
async def whatsapp_webhook(
    request: Request,
    From: str = Form(...),
    Body: str = Form(None),
    MediaUrl0: Optional[str] = Form(None),
    Latitude: Optional[float] = Form(None),
    Longitude: Optional[float] = Form(None)
):
    """
    Twilio Webhook endpoint for WhatsApp.
    Parses incoming messages and routes them to the WhatsAppSessionManager.
    """
    phone = From.replace("whatsapp:", "")
    logger.info(f"Incoming WhatsApp from {phone}: body='{Body}', media='{MediaUrl0}', loc=({Latitude}, {Longitude})")

    # Process the message through our stateful service
    reply_text = await WhatsAppSessionManager.process_message(
        phone=phone,
        body=Body or "",
        media_url=MediaUrl0,
        lat=Latitude,
        lon=Longitude
    )

    # Return TwiML response
    twiml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Message>{reply_text}</Message>
</Response>"""

    return Response(content=twiml, media_type="application/xml")
