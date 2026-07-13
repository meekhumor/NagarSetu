import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from config import settings
from routes import issues, complaint, resolve, heatmap, clusters, predictions, leaderboard
from routes import auth, geo, status, whatsapp
from core.logger import setup_logger

logger = setup_logger("nagarsetu.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("NagarSetu API starting up...")

    # Warm CoreML models (non-blocking — failures logged, don't crash startup)
    try:
        from services.classifier import warm_all_models
        warm_all_models()
    except Exception as e:
        logger.error(f"CoreML warm-up failed (non-fatal): {e}")

    yield
    logger.info("NagarSetu API shutting down...")


app = FastAPI(title="NagarSetu API", version="1.0.0", lifespan=lifespan)

# CORS — use regex in dev to match any local origin (localhost, 127.0.0.1, LAN IPs)
if settings.ENVIRONMENT == "development":
    app.add_middleware(
        CORSMiddleware,
        allow_origin_regex=r"https?://.*",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    origins = [o.strip() for o in settings.ALLOWED_ORIGINS.split(",")]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

@app.middleware("http")
async def log_requests(request: Request, call_next):
    # Log requests after CORS/other outer middleware
    start = time.time()
    response = await call_next(request)
    elapsed_ms = (time.time() - start) * 1000
    # Detailed log
    logger.info(
        f"{request.method} {request.url.path} → {response.status_code} ({elapsed_ms:.1f}ms) | {request.client.host}"
    )
    return response

app.include_router(auth.router,        prefix="/auth",        tags=["auth"])
app.include_router(issues.router,      prefix="/issues",      tags=["issues"])
app.include_router(complaint.router,   prefix="/issues",      tags=["complaint"])
app.include_router(resolve.router,     prefix="/issues",      tags=["resolve"])
app.include_router(status.router,      prefix="/issues",      tags=["status"])  # B-02
app.include_router(heatmap.router,     prefix="/heatmap",     tags=["heatmap"])
app.include_router(clusters.router,    prefix="/clusters",    tags=["clusters"])
app.include_router(predictions.router, prefix="/predictions", tags=["predictions"])
app.include_router(leaderboard.router,                        tags=["leaderboard"])
app.include_router(geo.router,         prefix="/geo",         tags=["geo"])
app.include_router(whatsapp.router,    prefix="/whatsapp",    tags=["whatsapp"])


@app.get("/health")
def health():
    return {"status": "ok", "service": "nagarsetu-api"}
