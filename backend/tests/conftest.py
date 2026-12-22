import os

# Settings need these to load. They are fake and never leave the test process.
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_SECRET_KEY", "test-secret")
os.environ["GROQ_API_KEY"] = ""
os.environ["GEMINI_API_KEY"] = ""
os.environ["MEDGEMMA_SPACE_URL"] = ""
os.environ["OLLAMA_URL"] = ""
