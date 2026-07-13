import logging
import sys
import os
from logging.handlers import RotatingFileHandler


def _get_level() -> int:
    raw = os.getenv("LOG_LEVEL", "INFO").upper()
    return getattr(logging, raw, logging.INFO)


def setup_logger(name: str) -> logging.Logger:
    logger = logging.getLogger(name)
    logger.setLevel(_get_level())

    if not logger.handlers:
        formatter = logging.Formatter(
            fmt="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )

        console_handler = logging.StreamHandler(sys.stdout)
        console_handler.setFormatter(formatter)
        logger.addHandler(console_handler)

        if os.getenv("ENVIRONMENT", "development") == "production":
            os.makedirs("logs", exist_ok=True)
            file_handler = RotatingFileHandler(
                "logs/nagarsetu.log",
                maxBytes=10 * 1024 * 1024,
                backupCount=3,
            )
            file_handler.setFormatter(formatter)
            logger.addHandler(file_handler)

    return logger


get_logger = setup_logger
