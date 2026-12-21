---
title: TACIT MedGemma
sdk: gradio
python_version: "3.12"
app_file: app.py
pinned: false
---

# TACIT structuring Space (MedGemma 2 E4B)

This folder is the code for the Hugging Face Space that runs MedGemma 2 for TACIT. The TACIT backend calls its `structure` API. If the Space doesn't answer in time, the backend falls back to the Ollama laptop, then Gemini (labeled "Structured by Gemini (fallback)"), then the cached demo summary.

## Setup

1. Use a Hugging Face account with a verified email that is more than 30 days old. Free accounts can run up to 2 ZeroGPU Spaces.
2. Open [google/medgemma-2-E4B-it](https://huggingface.co/google/medgemma-2-E4B-it) and accept the HAI-DEF terms of use. The model is gated, so the Space can't download it until you do.
3. Create a new Space: SDK **Gradio**, hardware **ZeroGPU**, visibility **Private**.
4. Upload `app.py`, `requirements.txt` and this `README.md` (or push this folder to the Space's git repo).
5. In the Space settings, add a secret `HF_TOKEN` holding a read token from the account that accepted the terms, so the Space can download the gated weights.
6. In `backend/.env` (and Render's environment settings) set:
   - `MEDGEMMA_SPACE_URL=https://<user>-<space-name>.hf.space`
   - `MEDGEMMA_SPACE_API_NAME=structure`
   - `HF_TOKEN=<a read token for the same account>`. The backend needs it because the Space is private.

## Limits

- **Daily quota:** free accounts get 5 minutes of ZeroGPU time per day. Each call reserves up to 40 seconds, and a typical summary should take far less. Plan the demo around this, and test the Space before your slot.
- **Slow first call:** the first call after the Space sleeps can be slow while the model loads. Call it once a few minutes before the demo.
- **Visibility:** keep the Space private. A public Space lets anyone use up your quota.

## Testing it

From the backend folder, with the three variables above set:

```bash
uv run python -c "import asyncio; from app.services.structure import _call_space; print(asyncio.run(_call_space('Return {\"missing_information\": []} as JSON.')))"
```
