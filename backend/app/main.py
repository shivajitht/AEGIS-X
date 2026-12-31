"""FastAPI entrypoint for AEGIS-X."""
from __future__ import annotations

import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from typing import Deque, Dict

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router as api_router
from app.core.config import settings
from app.core.database import SessionLocal, init_db
from app.services.seed import seed_database


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("aegis-x")

# Lightweight in-memory sliding-window rate limiter (protects free-tier public hosting)
_RATE_WINDOW_SEC = 60.0
_RATE_MAX_REQUESTS = 180
_request_buckets: Dict[str, Deque[float]] = defaultdict(deque)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Initializing AEGIS-X database and synthetic city topology...")
    init_db()
    db = SessionLocal()
    try:
        seed_database(db)
        logger.info("AEGIS-X database ready (SIMULATED data mode).")
    finally:
        db.close()
    yield
    logger.info("Shutting down AEGIS-X API.")


app = FastAPI(
    title="AEGIS-X Intelligence API",
    description=(
        "Autonomous Intelligence for Predicting, Simulating and Preventing Critical "
        "Infrastructure Failures. Operates exclusively on simulated demonstration data."
    ),
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    path = request.url.path
    if path.startswith("/api/") and path != "/api/health":
        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        bucket = _request_buckets[client_ip]
        while bucket and now - bucket[0] > _RATE_WINDOW_SEC:
            bucket.popleft()
        if len(bucket) >= _RATE_MAX_REQUESTS:
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded. Please wait briefly before retrying."},
            )
        bucket.append(now)
    return await call_next(request)


app.include_router(api_router, prefix="/api")
