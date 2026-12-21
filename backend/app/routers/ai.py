"""Stateless AI routes: transcription and translation. Rate-limited per user and IP."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field, StringConstraints
from starlette.formparsers import MultiPartParser

from app.auth import CurrentUser
from app.config import get_settings
from app.rate_limit import ai_rate_limit
from app.services.transcribe import transcribe_audio
from app.services.translate import translate_texts
from app.services.vocabulary import extract_corrections, learn_corrections, vocabulary_hint

router = APIRouter()

# Starlette spools uploads over 1 MB to a temp file on disk. Keep audio up to the size cap in memory
# so it is never written to disk on the accepted path.
MultiPartParser.spool_max_size = max(MultiPartParser.spool_max_size, get_settings().max_audio_bytes + 1)

LANG_PATTERN = r"^[a-z]{2,3}(-[A-Za-z]{2,4})?$"
LangCode = Annotated[str, StringConstraints(pattern=LANG_PATTERN)]


class TranscriptSegment(BaseModel):
    text: str
    unsure: bool


class TranscribeResponse(BaseModel):
    text: str
    language: str | None
    source: Literal["groq", "demo-sample"]
    # Parts Whisper itself scored as unsure, so the patient can be asked to check them.
    segments: list[TranscriptSegment] = []
    used_vocabulary: bool = False


class CorrectionRequest(BaseModel):
    language: LangCode
    heard: Annotated[str, StringConstraints(min_length=1, max_length=4000)]
    said: Annotated[str, StringConstraints(min_length=1, max_length=4000)]


class CorrectionResponse(BaseModel):
    learned: int


class TranslateRequest(BaseModel):
    texts: list[Annotated[str, StringConstraints(max_length=2000)]] = Field(max_length=50)
    source_language: LangCode
    target_language: LangCode


class TranslateResponse(BaseModel):
    texts: list[str]
    translation_by: Literal["ai", "none", "demo-sample"]


@router.post("/transcribe", response_model=TranscribeResponse)
async def transcribe(
    audio: Annotated[UploadFile, File()],
    language: Annotated[str | None, Form(pattern=LANG_PATTERN)] = None,
    user: CurrentUser = Depends(ai_rate_limit),
) -> TranscribeResponse:
    content_type = (audio.content_type or "").split(";")[0].strip().lower()
    if not content_type.startswith("audio/"):
        await audio.close()
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Upload must be an audio file")

    limit = get_settings().max_audio_bytes
    data = await audio.read(limit + 1)
    await audio.close()
    if len(data) > limit:
        del data
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Audio is larger than 10 MB")
    if not data:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Audio is empty")

    hint = await vocabulary_hint(user.id, language) if user.role == "patient" else None
    try:
        result = await transcribe_audio(data, audio.filename or "audio", audio.content_type, language, hint)
    finally:
        del data  # audio is discarded as soon as it's transcribed
    return TranscribeResponse(
        text=result.text,
        language=result.language,
        source=result.source,  # type: ignore[arg-type]
        segments=[TranscriptSegment(text=sg.text, unsure=sg.unsure) for sg in result.segments],
        used_vocabulary=result.used_vocabulary,
    )


@router.post("/corrections", response_model=CorrectionResponse)
async def corrections(body: CorrectionRequest, user: CurrentUser = Depends(ai_rate_limit)) -> CorrectionResponse:
    """The patient fixed what Whisper heard. Learn the changed words for next time."""
    if user.role != "patient":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only patients have a vocabulary")
    pairs = extract_corrections(body.heard, body.said)
    learned = await learn_corrections(user.id, body.language, pairs)
    return CorrectionResponse(learned=learned)


@router.post("/translate", response_model=TranslateResponse)
async def translate(
    body: TranslateRequest,
    _user: CurrentUser = Depends(ai_rate_limit),
) -> TranslateResponse:
    texts, by = await translate_texts(body.texts, body.source_language, body.target_language)
    return TranslateResponse(texts=texts, translation_by=by)  # type: ignore[arg-type]
