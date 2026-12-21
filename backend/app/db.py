"""Supabase client using the secret key. It bypasses RLS, so every caller must check role and ownership first."""

from supabase import AsyncClient, acreate_client

from app.config import get_settings

_client: AsyncClient | None = None


async def get_db() -> AsyncClient:
    global _client
    if _client is None:
        s = get_settings()
        _client = await acreate_client(s.supabase_url, s.supabase_secret_key)
    return _client


async def audit(actor_id: str, action: str, *, summary_id: str | None = None, target_id: str | None = None) -> None:
    """Record who did what. Metadata only, never summary content."""
    db = await get_db()
    await db.table("audit_log").insert(
        {"actor_id": actor_id, "action": action, "summary_id": summary_id, "target_id": target_id}
    ).execute()
