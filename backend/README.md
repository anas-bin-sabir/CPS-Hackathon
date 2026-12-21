# TACIT backend

FastAPI service for TACIT. It verifies Supabase access tokens, does every database write, and calls the AI providers. The API contract is in [`../docs/api.md`](../docs/api.md).

The Supabase secret key used here bypasses RLS. Every route checks role and ownership in code.

## Run locally

Requires Python 3.12+ and [uv](https://docs.astral.sh/uv/).

```bash
cd backend
uv sync
cp .env.example .env   # then fill in the values; never commit .env
uv run uvicorn app.main:app --reload
```

The API runs at http://localhost:8000. Interactive docs are at http://localhost:8000/docs, and `GET /health` returns `{"status": "ok"}`.

Set `NEXT_PUBLIC_API_URL=http://localhost:8000` in `frontend/.env.local` and make sure `CORS_ORIGINS` in `.env` includes the frontend origin.

To load the starter pictogram library, run `supabase db reset` locally (it applies `supabase/seed.sql`) or paste `supabase/seed.sql` into the SQL editor of the hosted project.

## Deploy to Render

`render.yaml` in this folder is a Render Blueprint for a free web service. In the Render dashboard choose **New > Blueprint** and point it at this repo, or create a web service by hand with:

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Runtime | Python |
| Build command | `uv sync --frozen` |
| Start command | `uv run uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health check path | `/health` |

Set the environment variables from `.env.example` in the service's **Environment** settings, never in the repo. The Blueprint lists them with `sync: false`, so Render asks for each value on first deploy. At minimum set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, and `CORS_ORIGINS` (the deployed frontend URL).

Set a spending cap in the Groq, Google AI Studio and Hugging Face consoles. The demo link is public, and the per-visitor rate limit only slows misuse down.

Render's free plan sleeps after inactivity. Opening `/health` a minute before the demo wakes it up.
