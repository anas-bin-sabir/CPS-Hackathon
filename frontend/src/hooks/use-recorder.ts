"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MessageKey } from "@/i18n/en";

// Records one short clip with MediaRecorder for server-side transcription (Whisper).
// The microphone is requested only inside start(), which must be called from a tap.
// Audio lives in memory only until the caller sends it; nothing is stored or persisted.

export type RecorderState = "idle" | "recording" | "processing" | "error";

export const MAX_SECONDS = 60;

const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

// Minimal Web Speech API types (not in the TS DOM lib).
type SpeechResultList = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: SpeechResultList }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

// Browser speech recognition expects a regional tag; a bare "ur" or "pa" is often not recognised.
const RECOGNITION_TAGS: Record<string, string> = {
  en: "en-US",
  ur: "ur-PK",
  pa: "pa-Guru-IN",
  ar: "ar-SA",
  hi: "hi-IN",
  bn: "bn-BD",
  es: "es-ES",
  fr: "fr-FR",
  pt: "pt-PT",
  pl: "pl-PL",
  so: "so-SO",
  zh: "zh-CN",
};

function recognitionLang(language?: string): string {
  const code = (language || "en").toLowerCase();
  return RECOGNITION_TAGS[code] ?? code;
}

function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** iOS shares one audio session; running speech recognition next to MediaRecorder can break the recording. */
function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return undefined;
  return MIME_CANDIDATES.find((t) => MediaRecorder.isTypeSupported(t));
}

/**
 * Why recording can't work in this browser (a message key), or null if it should.
 * Safe to call during render on the client.
 */
export function recorderUnsupportedReason(): MessageKey | null {
  if (typeof window === "undefined") return null;
  if (!window.isSecureContext) return "recorder.insecure";
  if (!navigator.mediaDevices?.getUserMedia) return "recorder.noMicrophoneApi";
  if (typeof MediaRecorder === "undefined") return "recorder.noRecorder";
  return null;
}

function messageFor(err: unknown): MessageKey {
  const name = err instanceof DOMException || err instanceof Error ? err.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "recorder.blocked";
    case "NotFoundError":
    case "OverconstrainedError":
      return "recorder.notFound";
    case "NotReadableError":
    case "AbortError":
      return "recorder.busy";
    default:
      return "recorder.failed";
  }
}

export function useRecorder({
  language,
  onAutoStop,
}: {
  /** ISO code for interim live text, e.g. "ur". */
  language?: string;
  /** Called with the clip when recording stops at the time limit. */
  onAutoStop?: (blob: Blob) => void;
} = {}) {
  const [state, setState] = useState<RecorderState>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<MessageKey | null>(null);
  const [interim, setInterim] = useState("");
  // Live input volume from 0 to 1, for the on-screen level meter. Stays 0 where metering is skipped.
  const [level, setLevel] = useState(0);
  const meterRef = useRef<{ ctx: AudioContext; raf: number } | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const stopPromiseRef = useRef<Promise<Blob | null> | null>(null);
  const onAutoStopRef = useRef(onAutoStop);
  useEffect(() => {
    onAutoStopRef.current = onAutoStop;
  }, [onAutoStop]);

  const releaseDevices = useCallback(() => {
    if (meterRef.current) {
      cancelAnimationFrame(meterRef.current.raf);
      meterRef.current.ctx.close().catch(() => {});
      meterRef.current = null;
      setLevel(0);
    }
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    try {
      recognitionRef.current?.abort();
    } catch {}
    recognitionRef.current = null;
  }, []);

  const stop = useCallback((): Promise<Blob | null> => {
    if (stopPromiseRef.current) return stopPromiseRef.current;
    const rec = recorderRef.current;
    if (!rec || rec.state === "inactive") {
      releaseDevices();
      return Promise.resolve(null);
    }
    stopPromiseRef.current = new Promise<Blob | null>((resolve) => {
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || chunksRef.current[0]?.type || "audio/webm" });
        chunksRef.current = [];
        recorderRef.current = null;
        stopPromiseRef.current = null;
        releaseDevices();
        if (blob.size === 0) {
          setError("recorder.noSound");
          setState("error");
          resolve(null);
        } else {
          setState("processing");
          resolve(blob);
        }
      };
      try {
        recognitionRef.current?.stop();
      } catch {}
      rec.stop();
    });
    return stopPromiseRef.current;
  }, [releaseDevices]);

  /** Starts recording. Resolves to an error message key if the microphone can't be used, else null. */
  const start = useCallback(async (): Promise<MessageKey | null> => {
    if (recorderRef.current) return null;
    setError(null);
    setInterim("");
    setElapsed(0);

    const unsupported = recorderUnsupportedReason();
    if (unsupported) {
      setError(unsupported);
      setState("error");
      return unsupported;
    }

    let stream: MediaStream;
    try {
      // Only here, after a tap on "Speak".
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      const msg = messageFor(err);
      setError(msg);
      setState("error");
      return msg;
    }
    streamRef.current = stream;

    let rec: MediaRecorder;
    try {
      const mimeType = pickMimeType();
      rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch (err) {
      releaseDevices();
      const msg = messageFor(err);
      setError(msg);
      setState("error");
      return msg;
    }
    chunksRef.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    rec.onerror = () => {
      releaseDevices();
      recorderRef.current = null;
      setError("recorder.stopped");
      setState("error");
    };
    recorderRef.current = rec;
    rec.start(1000);
    setState("recording");

    // Volume meter. Skipped on iOS, which shares one audio session with the recorder.
    if (!isIOS() && typeof AudioContext !== "undefined") {
      try {
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        const meter = { ctx, raf: 0 };
        let last = 0;
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let peak = 0;
          for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
          // Quiet speech peaks around 0.1 to 0.3, so scale up and clamp.
          const next = Math.min(1, (peak / 128) * 3);
          if (Math.abs(next - last) > 0.04) {
            last = next;
            setLevel(next);
          }
          meter.raf = requestAnimationFrame(tick);
        };
        meter.raf = requestAnimationFrame(tick);
        meterRef.current = meter;
      } catch {
        meterRef.current = null;
      }
    }

    const startedAt = Date.now();
    timerRef.current = setInterval(() => {
      const secs = Math.floor((Date.now() - startedAt) / 1000);
      setElapsed(secs);
      if (secs >= MAX_SECONDS) {
        stop().then((blob) => blob && onAutoStopRef.current?.(blob));
      }
    }, 250);

    // Optional live preview. The final transcript always comes from the server.
    const SR = getSpeechRecognition();
    if (SR && !isIOS()) {
      try {
        const r = new SR();
        r.lang = recognitionLang(language);
        r.continuous = true;
        r.interimResults = true;
        r.onresult = (e) => {
          let text = "";
          for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
          setInterim(text);
        };
        r.onerror = () => {};
        r.start();
        recognitionRef.current = r;
      } catch {
        recognitionRef.current = null;
      }
    }
    return null;
  }, [language, releaseDevices, stop]);

  /** Back to idle after the caller has finished with the clip (or to clear an error). */
  const reset = useCallback(() => {
    setState("idle");
    setError(null);
    setElapsed(0);
    setInterim("");
  }, []);

  // Release the microphone if the page unmounts mid-recording.
  useEffect(
    () => () => {
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") {
        rec.onstop = null;
        rec.stop();
      }
      recorderRef.current = null;
      chunksRef.current = [];
      releaseDevices();
    },
    [releaseDevices],
  );

  return { state, elapsed, maxSeconds: MAX_SECONDS, error, interim, level, start, stop, reset };
}
