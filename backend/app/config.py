from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All secrets come from the environment (backend/.env locally, Render settings in production)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Supabase
    supabase_url: str = Field(..., description="https://<ref>.supabase.co")
    supabase_publishable_key: str = ""  # used only for the /auth/v1/user token check fallback
    supabase_secret_key: str = Field(..., description="Server-only. Bypasses RLS.")

    @field_validator("supabase_url")
    @classmethod
    def _clean_supabase_url(cls, v: str) -> str:
        """Accept the common ways the URL gets pasted into a hosting dashboard: with quotes or
        spaces, a trailing slash, an API path such as /rest/v1, or no https://. Any of these
        otherwise makes every Supabase call fail with a connection error."""
        v = v.strip().strip("\"'").strip()
        if v and "://" not in v:
            v = "https://" + v
        v = v.rstrip("/")
        for suffix in ("/rest/v1", "/auth/v1"):
            if v.endswith(suffix):
                v = v[: -len(suffix)]
        return v.rstrip("/")

    @field_validator("supabase_publishable_key", "supabase_secret_key")
    @classmethod
    def _clean_key(cls, v: str) -> str:
        return v.strip().strip("\"'").strip()

    # CORS: comma-separated list of allowed frontend origins
    cors_origins: str = "http://localhost:3000"
    # Optional, for local development only: also allow origins matching this regex, e.g. the app
    # opened at 127.0.0.1 or from a phone on the same wifi. Leave empty in production.
    cors_origin_regex: str = ""

    # Groq (Whisper)
    groq_api_key: str = ""
    groq_whisper_model: str = "whisper-large-v3"
    # Text model on Groq: the last AI fallback for structuring, translation and doctor questions,
    # on a different provider and quota from Gemini. Empty to disable.
    groq_llm_model: str = "openai/gpt-oss-120b"

    # Gemini
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    # Tried in order when the main model fails or is out of quota (the free tier's limit is per
    # model). Comma-separated; empty to disable.
    gemini_fallback_models: str = "gemini-3.1-flash-lite"

    # MedGemma on a Hugging Face ZeroGPU Space (Gradio)
    medgemma_space_url: str = ""  # e.g. https://<user>-<space>.hf.space
    medgemma_space_api_name: str = "structure"
    hf_token: str = ""

    # MedGemma on the Ollama laptop behind a Cloudflare Tunnel
    ollama_url: str = ""  # e.g. https://tacit-ollama.example.com
    ollama_model: str = "medgemma2"
    ollama_auth_token: str = ""  # optional bearer token checked by the tunnel/proxy

    # Guest access for judges. "Try as doctor" signs into this one shared account.
    demo_mode: bool = True
    demo_doctor_email: str = "demo-doctor@example.com"

    # Timeouts (seconds) and limits. Worst case for structuring is space + ollama + ai (~60 s).
    ai_timeout_seconds: float = 15.0
    medgemma_timeout_seconds: float = 30.0  # ZeroGPU cold start can be slow
    ollama_timeout_seconds: float = 15.0
    rate_limit_per_minute: int = 10
    rate_limit_per_day: int = 150
    structure_rate_limit_per_minute: int = 4
    structure_rate_limit_per_day: int = 40
    # The per-IP limit is this many times the per-user limit. Judges and the audience usually share
    # one Wi-Fi network (one IP), so an equal limit would let a few people block everyone else.
    ip_rate_limit_multiplier: int = 10
    max_audio_bytes: int = 10 * 1024 * 1024
    # Proxies in front of the API that append to X-Forwarded-For (Render adds one). Used for the per-IP limit.
    trusted_proxy_hops: int = 1

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
