from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import admin, ai, contact, demo, doctor, me, summaries

settings = get_settings()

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


app.include_router(ai.router, prefix="/ai", tags=["ai"])
app.include_router(me.router, prefix="/me", tags=["me"])
app.include_router(summaries.router, prefix="/summaries", tags=["summaries"])
app.include_router(doctor.router, prefix="/doctor", tags=["doctor"])
app.include_router(admin.router, prefix="/admin", tags=["admin"])
app.include_router(demo.router, prefix="/demo", tags=["demo"])
app.include_router(contact.router, prefix="/contact", tags=["contact"])
