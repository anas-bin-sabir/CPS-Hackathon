"""Speech to text with Groq Whisper. Audio stays in memory and is never written to disk or logged."""

import logging
import time
from dataclasses import dataclass, field
from typing import Any

import groq

from app.config import get_settings
from app.services.demo import DEMO_LANGUAGE, DEMO_TRANSCRIPT

log = logging.getLogger(__name__)

# Groq accepts: flac mp3 mp4 mpeg mpga m4a ogg opus wav webm. Safari records audio/mp4, Chrome audio/webm.
_EXT_BY_TYPE = {
    "audio/webm": "webm",
    "audio/mp4": "mp4",
    "audio/x-m4a": "m4a",
    "audio/m4a": "m4a",
    "audio/aac": "m4a",
    "audio/ogg": "ogg",
    "audio/opus": "opus",
    "audio/wav": "wav",
    "audio/wave": "wav",
    "audio/x-wav": "wav",
    "audio/vnd.wave": "wav",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/flac": "flac",
    "audio/x-flac": "flac",
}
_ALLOWED_EXT = {"flac", "mp3", "mp4", "mpeg", "mpga", "m4a", "ogg", "opus", "wav", "webm"}

# Whisper's verbose_json reports the language as an English name. Map the common ones to ISO codes.
_LANG_NAMES = {
    "urdu": "ur", "english": "en", "hindi": "hi", "arabic": "ar", "punjabi": "pa", "bengali": "bn",
    "persian": "fa", "pashto": "ps", "french": "fr", "spanish": "es", "german": "de", "turkish": "tr",
    "chinese": "zh", "portuguese": "pt", "russian": "ru", "italian": "it", "polish": "pl",
    "somali": "so", "tamil": "ta", "gujarati": "gu", "sindhi": "sd", "nepali": "ne",
}


# A segment is "unsure" when Whisper's own scores say so. avg_logprob is the mean log probability of
# its tokens; below about -0.7 the words are often wrong. A high no_speech_prob means it may have
# heard noise as words. compression_ratio above 2.4 is Whisper's own sign of repeated, looping text.
UNSURE_AVG_LOGPROB = -0.7
UNSURE_NO_SPEECH = 0.5
UNSURE_COMPRESSION = 2.4
# Whisper writes plausible phrases ("Thank you for watching") over silence. A segment that is very
# likely not speech AND low confidence is dropped, never shown, so noise can't become a symptom.
HALLUCINATED_NO_SPEECH = 0.8
HALLUCINATED_AVG_LOGPROB = -1.0


@dataclass
class Segment:
    text: str
    unsure: bool


@dataclass
class Transcript:
    text: str
    language: str | None
    source: str  # "groq" | "demo-sample"
    segments: list[Segment] = field(default_factory=list)
    used_vocabulary: bool = False


def _get(obj: Any, name: str, default: Any = None) -> Any:
    return obj.get(name, default) if isinstance(obj, dict) else getattr(obj, name, default)


def segments_from(resp: Any) -> list[Segment]:
    """Split Whisper's verbose output into segments, each marked unsure or not."""
    out: list[Segment] = []
    for seg in _get(resp, "segments", None) or []:
        text = (_get(seg, "text", "") or "").strip()
        if not text:
            continue
        logprob = _get(seg, "avg_logprob", 0.0) or 0.0
        no_speech = _get(seg, "no_speech_prob", 0.0) or 0.0
        compression = _get(seg, "compression_ratio", 0.0) or 0.0
        unsure = logprob < UNSURE_AVG_LOGPROB or no_speech > UNSURE_NO_SPEECH or compression > UNSURE_COMPRESSION
        if no_speech > HALLUCINATED_NO_SPEECH and logprob < HALLUCINATED_AVG_LOGPROB:
            continue
        out.append(Segment(text=text, unsure=bool(unsure)))
    return out


def _filename_for(filename: str, content_type: str | None) -> str:
    base = (content_type or "").split(";")[0].strip().lower()
    ext = _EXT_BY_TYPE.get(base)
    if not ext:
        given = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        ext = given if given in _ALLOWED_EXT else "webm"
    return f"audio.{ext}"  # don't forward the client's filename


def _iso_language(detected: object, requested: str | None) -> str | None:
    if isinstance(detected, str) and detected:
        d = detected.strip().lower()
        if len(d) <= 3:
            return d
        if d in _LANG_NAMES:
            return _LANG_NAMES[d]
    return requested


async def transcribe_audio(
    data: bytes,
    filename: str,
    content_type: str | None,
    language: str | None,
    vocabulary_hint: str | None = None,
) -> Transcript:
    """Transcribe in memory. `vocabulary_hint` is the patient's learned words, passed to Whisper as
    its prompt so it favours them."""
    s = get_settings()
    if not s.groq_api_key:
        log.info("transcribe provider=groq status=skipped reason=no-key")
        return Transcript(DEMO_TRANSCRIPT, DEMO_LANGUAGE, "demo-sample")

    start = time.monotonic()
    try:
        kwargs: dict[str, Any] = {}
        if language:
            kwargs["language"] = language.split("-")[0].lower()
        if vocabulary_hint:
            kwargs["prompt"] = vocabulary_hint
        async with groq.AsyncGroq(api_key=s.groq_api_key, max_retries=0) as client:
            resp = await client.audio.transcriptions.create(
                model=s.groq_whisper_model,
                file=(_filename_for(filename, content_type), data),
                response_format="verbose_json",
                temperature=0,
                timeout=s.ai_timeout_seconds,
                **kwargs,
            )
        text = (getattr(resp, "text", "") or "").strip()
        # `language` isn't a declared field on Transcription; verbose_json returns it as an extra.
        lang = _iso_language(getattr(resp, "language", None), kwargs.get("language"))
        segments = segments_from(resp)
        if _get(resp, "segments", None):
            # Rebuild the text from the segments that survived, so dropped noise is not shown.
            text = " ".join(sg.text for sg in segments)
        if not text:
            # Heard nothing: say so. Never replace a real recording with the sample sentence.
            log.info("transcribe provider=groq status=no-speech")
            return Transcript("", lang, "groq")
        log.info(
            "transcribe provider=groq status=ok ms=%d segments=%d unsure=%d hint=%s",
            (time.monotonic() - start) * 1000,
            len(segments),
            sum(sg.unsure for sg in segments),
            bool(vocabulary_hint),
        )
        return Transcript(text, lang, "groq", segments, bool(vocabulary_hint))
    except Exception as e:  # noqa: BLE001 - any failure falls back to the demo sample
        log.warning(
            "transcribe provider=groq status=error type=%s ms=%d",
            type(e).__name__,
            (time.monotonic() - start) * 1000,
        )
        return Transcript(DEMO_TRANSCRIPT, DEMO_LANGUAGE, "demo-sample")
