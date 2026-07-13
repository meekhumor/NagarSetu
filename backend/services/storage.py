import boto3
from botocore.config import Config
from config import settings
from core.logger import get_logger

logger = get_logger("nagarsetu.storage")

_s3 = None


def _get_s3():
    global _s3
    if _s3 is None:
        _s3 = boto3.client(
            "s3",
            region_name=settings.AWS_REGION,
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            config=Config(signature_version="s3v4"),
        )
    return _s3


def upload_image(image_bytes: bytes, key: str, content_type: str = "image/jpeg") -> str:
    s3 = _get_s3()
    try:
        s3.put_object(
            Bucket=settings.S3_BUCKET,
            Key=key,
            Body=image_bytes,
            ContentType=content_type,
        )
        logger.info(f"S3 upload success: key={key} size={len(image_bytes)} bytes content_type={content_type}")
        return key
    except Exception as exc:
        logger.error(f"S3 upload failed: key={key} error={exc}")
        raise


def generate_presigned_url(key: str, expires_in: int = 3600) -> str:
    s3 = _get_s3()
    url = s3.generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.S3_BUCKET, "Key": key},
        ExpiresIn=expires_in,
    )
    logger.info(f"Presigned URL generated for key={key} expires_in={expires_in}s")
    return url
