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

### Demo data

`scripts/seed_demo_data.py` adds made-up people and activity so the dashboards and stats have something to show. It creates:

- 8 doctors with Pakistani names: 5 approved, 1 suspended, 2 waiting for approval;
- 20 patients, assigned to the approved doctors, and 4 guests;
- about 60 summaries over the last 30 days, in every status, with matching audit entries;
- 4 contact messages.

Emails use the reserved `tacit-demo.test` domain, so no email can reach a real inbox. All seeded accounts share one password.

```bash
cd backend
SEED_PASSWORD='choose-one' uv run python -m scripts.seed_demo_data   # without SEED_PASSWORD, a random one is printed once
uv run python -m scripts.seed_demo_data --clean                      # removes every seeded account and its data
```

The seeded accounts are real accounts in your Supabase project. Run `--clean` before the public demo if you don't want them there.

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
