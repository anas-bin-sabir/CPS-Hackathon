import logging
from urllib.parse import urlsplit

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import admin, ai, contact, demo, doctor, me, summaries

settings = get_settings()
log = logging.getLogger("tacit")
log.warning("supabase host=%s", urlsplit(settings.supabase_url).netloc or "<not a valid URL>")

app = FastAPI(title="TACIT API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.cors_origin_regex or None,
    allow_credentials=False,  # auth uses a bearer header, not cookies
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/supabase")
async def health_supabase() -> dict[str, str]:
    """Can this server reach Supabase? Shows only the project host (public) and an error type,
    never a key. Use it after changing SUPABASE_URL in the hosting dashboard."""
    s = get_settings()
    host = urlsplit(s.supabase_url).netloc or s.supabase_url[:60]
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            r = await client.get(f"{s.supabase_url}/auth/v1/health", headers={"apikey": s.supabase_publishable_key})
    except httpx.HTTPError as e:
        log.warning("supabase health failed host=%s type=%s", host, type(e).__name__)
        return {"supabase": "unreachable", "host": host, "error": type(e).__name__}
    if r.status_code == 200:
        return {"supabase": "ok", "host": host}
    # 401 here usually means SUPABASE_PUBLISHABLE_KEY is missing or belongs to another project.
    return {"supabase": f"http {r.status_code}", "host": host}


app.include_router(ai.router, prefix="/ai", tags=["ai"])
app.include_router(me.router, prefix="/me", tags=["me"])
app.include_router(summaries.router, prefix="/summaries", tags=["summaries"])
app.include_router(doctor.router, prefix="/doctor", tags=["doctor"])
app.include_router(admin.router, prefix="/admin", tags=["admin"])
app.include_router(demo.router, prefix="/demo", tags=["demo"])
app.include_router(contact.router, prefix="/contact", tags=["contact"])
