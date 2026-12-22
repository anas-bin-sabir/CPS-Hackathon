"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// Read-aloud with the browser's built-in speech synthesis. Nothing is sent to a server.
// Voices load asynchronously in most browsers, so the list is tracked as an external store
// that updates on `voiceschanged`.

const NO_VOICES: SpeechSynthesisVoice[] = [];
let cachedVoices: SpeechSynthesisVoice[] = NO_VOICES;

function isSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

function readVoices() {
  const v = window.speechSynthesis.getVoices();
  // Keep the same array reference until the list changes, as useSyncExternalStore requires.
  if (v.length !== cachedVoices.length) cachedVoices = v.length ? v : NO_VOICES;
  return cachedVoices;
}

function subscribeVoices(onChange: () => void) {
  if (!isSupported()) return () => {};
  const synth = window.speechSynthesis;
  const handler = () => {
    readVoices();
    onChange();
  };
  synth.addEventListener?.("voiceschanged", handler);
  return () => synth.removeEventListener?.("voiceschanged", handler);
}

const getVoices = () => (isSupported() ? readVoices() : NO_VOICES);
const getServerVoices = () => NO_VOICES;
const noopSubscribe = () => () => {};

function normalize(tag: string) {
  return tag.toLowerCase().replace(/_/g, "-");
}

function pickVoice(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | null {
  const want = normalize(lang);
  const base = want.split("-")[0];
  const matches = voices.filter((v) => {
    const have = normalize(v.lang);
    return have === want || have.split("-")[0] === base;
  });
  if (!matches.length) return null;
  return (
    matches.find((v) => normalize(v.lang) === want && v.localService) ??
    matches.find((v) => normalize(v.lang) === want) ??
    matches.find((v) => v.localService) ??
    matches[0]
  );
}

export type Speaker = ReturnType<typeof useSpeak>;

/** One piece of text to read. A plain string uses the `lang` passed to `speak()`. */
export type SpeechPart = string | { text: string; lang: string };

export function useSpeak() {
  const supported = useSyncExternalStore(noopSubscribe, isSupported, () => false);
  const voices = useSyncExternalStore(subscribeVoices, getVoices, getServerVoices);
  const [speaking, setSpeaking] = useState(false);
  // Keep utterances referenced: some browsers drop `onend` if the object is garbage-collected.
  const queue = useRef<SpeechSynthesisUtterance[]>([]);
  const owner = useRef(false);

  const voicesReady = voices.length > 0;

  /** True when this device has a voice for `lang`. Before voices load, assume yes. */
  const hasVoice = useCallback(
    (lang: string) => supported && (!voicesReady || pickVoice(voices, lang) !== null),
    [supported, voicesReady, voices],
  );

  const stop = useCallback(() => {
    if (!isSupported()) return;
    if (owner.current) window.speechSynthesis.cancel();
    owner.current = false;
    queue.current = [];
    setSpeaking(false);
  }, []);

  /**
   * Read `text` (or several parts in order) in `lang`. A part can carry its own language, e.g. an
   * Urdu field label followed by an English value. Returns false when it can't: no speech support,
   * or the loaded voice list has nothing for any part's language.
   */
  const speak = useCallback(
    (text: SpeechPart | SpeechPart[], lang: string): boolean => {
      if (!isSupported()) return false;
      const parts = (Array.isArray(text) ? text : [text])
        .map((p) => (typeof p === "string" ? { text: p.trim(), lang } : { text: p.text.trim(), lang: p.lang || lang }))
        .filter((p) => p.text)
        .map((p) => ({ ...p, voice: voicesReady ? pickVoice(voices, p.lang) : null }))
        // With a loaded voice list and no match, the browser would read with a wrong-language voice.
        .filter((p) => !voicesReady || p.voice);
      if (!parts.length) return false;

      const synth = window.speechSynthesis;
      synth.cancel();
      const utterances = parts.map((p) => {
        const u = new SpeechSynthesisUtterance(p.text);
        u.lang = p.voice?.lang ?? p.lang;
        if (p.voice) u.voice = p.voice;
        u.rate = 0.95;
        return u;
      });
      const last = utterances[utterances.length - 1];
      const done = () => {
        if (queue.current !== utterances) return;
        owner.current = false;
        queue.current = [];
        setSpeaking(false);
      };
      last.onend = done;
      utterances.forEach((u) => {
        u.onerror = done;
      });
      queue.current = utterances;
      owner.current = true;
      setSpeaking(true);
      utterances.forEach((u) => synth.speak(u));
      return true;
    },
    [voices, voicesReady],
  );

  useEffect(
    () => () => {
      if (owner.current && isSupported()) window.speechSynthesis.cancel();
    },
    [],
  );

  return { supported, speaking, speak, stop, hasVoice, voicesReady };
}
