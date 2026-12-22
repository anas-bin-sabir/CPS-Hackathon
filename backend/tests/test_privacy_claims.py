"""Structural checks for the privacy claims in the README and project rules."""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "backend" / "app"


def test_audio_is_never_written_to_disk():
    for rel in ("services/transcribe.py", "routers/ai.py"):
        src = (APP / rel).read_text()
        for banned in ("open(", "tempfile", "write_bytes", "NamedTemporaryFile", "shutil"):
            assert banned not in src, f"{rel} uses {banned}"


def test_browser_has_no_write_grants():
    for sql in (ROOT / "supabase" / "migrations").glob("*.sql"):
        for line in sql.read_text().lower().splitlines():
            if line.startswith("grant") and re.search(r"\b(insert|update|delete|all)\b", line) and "function" not in line:
                raise AssertionError(f"{sql.name}: {line}")


def test_no_secret_uses_next_public_prefix():
    pattern = re.compile(r"NEXT_PUBLIC_\w*(SECRET|SERVICE|GROQ|GEMINI|HF_|TOKEN|PRIVATE)", re.I)
    for path in (ROOT / "frontend").rglob("*"):
        if path.is_file() and "node_modules" not in path.parts and ".next" not in path.parts and path.suffix in {
            ".ts", ".tsx", ".js", ".mjs", ".json", ".example", ".md",
        }:
            assert not pattern.search(path.read_text(errors="ignore")), path


def test_ai_is_never_called_from_the_browser():
    for path in (ROOT / "frontend" / "src").rglob("*.ts*"):
        src = path.read_text(errors="ignore")
        for host in ("api.groq.com", "generativelanguage.googleapis.com", "huggingface.co/api"):
            assert host not in src, f"{path} calls {host}"


def test_no_analytics_scripts():
    pkg = (ROOT / "frontend" / "package.json").read_text().lower()
    for tracker in ("analytics", "posthog", "mixpanel", "hotjar", "sentry", "fullstory", "gtag"):
        assert tracker not in pkg, tracker
