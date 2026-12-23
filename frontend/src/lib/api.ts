"use client";

import type { EmailOtpType } from "@supabase/supabase-js";
import { apiBaseUrl } from "@/lib/api-url";
import { getSupabase } from "@/lib/supabase";
import type {
  AdminStats,
  ArasaacResult,
  LabelSource,
  DoctorResponse,
  DoctorSummary,
  NextStep,
  QuestionSource,
  RedFlag,
  ResponseQuestion,
  TranslatedQuestion,
  ItemConfirmation,
  PictogramTap,
  Preferences,
  Profile,
  Role,
  Summary,
  TranslationBy,
} from "@/types";

// FastAPI client. Every call sends the user's Supabase access token as a Bearer header.
// The backend verifies it and checks role and ownership. No AI keys ever reach the browser.

export type TranscriptSegment = { text: string; unsure: boolean };
export type TranscribeResult = {
  text: string;
  language: string | null;
  source: "groq" | "demo-sample";
  /** Parts Whisper itself scored as unsure, so the patient can be asked to check them. */
  segments?: TranscriptSegment[];
  /** Whether the patient's learned vocabulary was passed to Whisper. */
  used_vocabulary?: boolean;
};


export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function send<T>(path: string, init: RequestInit, token: string | null): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");

  const res = await fetch(`${apiBaseUrl()}${path}`, { ...init, headers });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") msg = body.detail;
    } catch {}
    throw new ApiError(res.status, msg);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

/**
 * Errors worth retrying: the request never got an answer from our API (network drop, CORS-less
 * proxy error page, server waking up) or the proxy/API said "try again" (429, 502, 503, 504).
 */
export function isTransientError(err: unknown): boolean {
  if (err instanceof TypeError) return true; // fetch() itself failed
  return err instanceof ApiError && [408, 429, 502, 503, 504].includes(err.status);
}

/** Message for a session that can't be refreshed. Shown instead of the backend's raw token error. */
export const SESSION_ENDED = "Your session ended. Please sign in again.";

let refreshing: Promise<string | null> | null = null;

/** One refresh at a time, shared by all callers, so parallel 401s don't hit Supabase's refresh limit. */
function refreshToken(): Promise<string | null> {
  refreshing ??= getSupabase()
    .auth.refreshSession()
    .then(({ data }) => data.session?.access_token ?? null)
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function currentToken(): Promise<string | null> {
  const { data } = await getSupabase().auth.getSession();
  const session = data.session;
  if (!session) return null;
  // A token about to expire may be expired by the time the request arrives (sleeping tabs, slow
  // networks). Refresh it first.
  const expiresAt = (session.expires_at ?? 0) * 1000;
  if (expiresAt && expiresAt - Date.now() < 60_000) return (await refreshToken()) ?? session.access_token;
  return session.access_token;
}

/**
 * Authenticated call. If the backend rejects the token (expired while a tab slept, or signed with a
 * rotated key), refresh the session once and retry before giving up.
 */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isRead = !init.method || init.method.toUpperCase() === "GET";
  try {
    return await authedRequest<T>(path, init);
  } catch (err) {
    // A short network, proxy or Supabase blip (fetch failing outright, or 502/503/504 from Render's
    // proxy while the API restarts or wakes up). Reads are safe to repeat, so try once more before
    // showing an error. A write is repeated only if the API was really down (asleep on Render's
    // free plan): then the first attempt never reached it, so repeating can't save twice.
    const transient = isTransientError(err);
    if (!transient) throw err;
    const wasDown = !(await apiIsUp());
    if (wasDown) {
      if (!(await waitForApi())) throw err;
      return authedRequest<T>(path, init);
    }
    if (!isRead) throw err;
    await new Promise((r) => setTimeout(r, 800));
    return authedRequest<T>(path, init);
  }
}

async function apiIsUp(timeoutMs = 4000): Promise<boolean> {
  try {
    const res = await fetch(`${apiBaseUrl()}/health`, { signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

let waking: Promise<boolean> | null = null;

/**
 * Wait until the API answers /health, for up to about a minute (Render's free plan sleeps after a
 * quiet period and takes 30 to 60 s to wake). Shared by every caller.
 */
export function waitForApi(): Promise<boolean> {
  waking ??= (async () => {
    const until = Date.now() + 70_000;
    while (Date.now() < until) {
      if (await apiIsUp(10_000)) return true;
      await new Promise((r) => setTimeout(r, 2000));
    }
    return false;
  })().finally(() => {
    waking = null;
  });
  return waking;
}

let warmed = false;

/** Fire-and-forget wake-up call, so the API is awake by the time the user taps Continue. */
export function warmUpApi() {
  if (warmed || typeof window === "undefined") return;
  warmed = true;
  void waitForApi();
}

async function authedRequest<T>(path: string, init: RequestInit): Promise<T> {
  const token = await currentToken();
  if (!token) throw new ApiError(401, SESSION_ENDED);
  try {
    return await send<T>(path, init, token);
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401) throw err;
    const fresh = await refreshToken();
    if (!fresh || fresh === token) throw new ApiError(401, SESSION_ENDED);
    try {
      return await send<T>(path, init, fresh);
    } catch (retryErr) {
      if (retryErr instanceof ApiError && retryErr.status === 401) throw new ApiError(401, SESSION_ENDED);
      throw retryErr;
    }
  }
}

/** Call for the few routes that work before sign-in (guest access). Sends no token. */
async function publicRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await send<T>(path, init, null);
  } catch (err) {
    // Same rule as request(): repeat only if the API was asleep, so the first call never arrived.
    if (!isTransientError(err) || (await apiIsUp()) || !(await waitForApi())) throw err;
    return send<T>(path, init, null);
  }
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  // Demo (no sign-in needed): one-time token for the shared demo doctor.
  demoDoctorSession: () =>
    publicRequest<{ token_hash: string; type: EmailOtpType }>("/demo/doctor-session", { method: "POST" }),
  // A new guest patient's sample history (one answered summary, one waiting). Guests only, once.
  demoPatientHistory: () => request<{ added: number }>("/demo/patient-history", { method: "POST" }),

  // AI
  transcribe(audio: Blob, language?: string) {
    const fd = new FormData();
    // Safari records audio/mp4; the extension must match so the server-side decoder accepts it.
    const ext = audio.type.includes("mp4") ? "mp4" : audio.type.includes("ogg") ? "ogg" : "webm";
    fd.append("audio", audio, `speech.${ext}`);
    if (language) fd.append("language", language);
    return request<TranscribeResult>("/ai/transcribe", { method: "POST", body: fd });
  },
  /** The patient fixed the transcript: teach TACIT their words for next time. */
  learnCorrection(language: string, heard: string, said: string) {
    return request<{ learned: number }>("/ai/corrections", {
      method: "POST",
      body: json({ language, heard, said }),
    });
  },
  translate(texts: string[], source_language: string, target_language: string) {
    return request<{ texts: string[]; translation_by: TranslationBy }>("/ai/translate", {
      method: "POST",
      body: json({ texts, source_language, target_language }),
    });
  },

  // Me
  me: () => request<Profile>("/me"),
  updateMe: (body: { display_name?: string; preferences?: Preferences; communication_needs?: string }) =>
    request<Profile>("/me", { method: "PATCH", body: json(body) }),
  requestDoctor: () => request<Profile>("/me/request-doctor", { method: "POST" }),

  // Summaries
  createSummary: (body: {
    patient_language: string;
    original_text?: string | null;
    translated_text?: string | null;
    input_modes: string[];
    pictograms: PictogramTap[];
    follow_up_of?: string | null;
  }) => request<Summary>("/summaries", { method: "POST", body: json(body) }),
  /** 202: returns the row in `processing` at once; the AI runs in the background. */
  structure: (id: string) => request<Summary>(`/summaries/${id}/structure`, { method: "POST" }),
  editFields: (id: string, body: { edits?: { key: string; value: string }[]; remove?: string[] }) =>
    request<Summary>(`/summaries/${id}/fields`, { method: "PATCH", body: json(body) }),
  redFlags: (id: string) => request<{ flags: RedFlag[] }>(`/summaries/${id}/red-flags`),
  share: (id: string, body: { item_confirmations: Record<string, ItemConfirmation>; urgent: boolean }) =>
    request<Summary>(`/summaries/${id}/share`, { method: "POST", body: json(body) }),

  // Doctor
  doctorSummary: (id: string) => request<DoctorSummary>(`/doctor/summaries/${id}`),
  /** shared -> reviewed. Returns the row without the patient-only columns (no `patient`). */
  markReviewed: (id: string) =>
    request<Omit<DoctorSummary, "patient">>(`/doctor/summaries/${id}/review`, { method: "POST" }),

  /** MedGemma drafts follow-up questions for the doctor to edit. Never sent automatically. */
  suggestQuestions: (id: string) =>
    request<{ questions: string[]; suggested_by: QuestionSource }>(`/doctor/summaries/${id}/suggest-questions`, {
      method: "POST",
    }),
  /** The doctor's questions in the patient's language, with a back-translation to check. */
  translateQuestions: (id: string, questions: string[]) =>
    request<{ language: string; questions: TranslatedQuestion[] }>(`/doctor/summaries/${id}/translate-questions`, {
      method: "POST",
      body: json({ questions }),
    }),
  /** Send the next step and follow-up questions to the patient. Also marks the summary reviewed. */
  sendResponse: (id: string, body: { next_step: NextStep | null; questions: ResponseQuestion[] }) =>
    request<DoctorResponse>(`/doctor/summaries/${id}/response`, { method: "PUT", body: json(body) }),
  /** Private note, visible only to this doctor. An empty note deletes it. */
  saveNote: (id: string, note: string) =>
    request<{ note: { note: string; updated_at: string } | null }>(`/doctor/summaries/${id}/note`, {
      method: "PUT",
      body: json({ note }),
    }),
  // Admin
  setRole: (id: string, role: Role) => request<Profile>(`/admin/users/${id}/role`, { method: "POST", body: json({ role }) }),
  suspend: (id: string, suspended: boolean) =>
    request<Profile>(`/admin/users/${id}/suspend`, { method: "POST", body: json({ suspended }) }),
  deleteUser: (id: string) => request<void>(`/admin/users/${id}`, { method: "DELETE" }),
  adminStats: (days: number) => request<AdminStats>(`/admin/stats?days=${days}`),
  approveDoctor: (id: string, approved: boolean) =>
    request<Profile>(`/admin/doctors/${id}/approve`, { method: "POST", body: json({ approved }) }),
  assign: (doctor_id: string, patient_id: string) =>
    request<void>("/admin/assignments", { method: "POST", body: json({ doctor_id, patient_id }) }),
  unassign: (doctor_id: string, patient_id: string) =>
    request<void>("/admin/assignments", { method: "DELETE", body: json({ doctor_id, patient_id }) }),
  upsertPictogram: (id: string, body: Record<string, unknown>) =>
    request<unknown>(`/admin/pictograms/${encodeURIComponent(id)}`, { method: "PUT", body: json(body) }),
  /** ARASAAC search by an English word (proxied and cached by the backend). */
  searchArasaac: (q: string) =>
    request<{ results: ArasaacResult[] }>(`/admin/pictograms/arasaac?q=${encodeURIComponent(q)}`),
  /** Suggested labels for review; nothing is saved. */
  suggestPictogramLabels: (body: { english: string; languages: string[]; arasaac_id: number | null }) =>
    request<{ labels: Record<string, string>; sources: Record<string, LabelSource> }>("/admin/pictograms/suggest-labels", {
      method: "POST",
      body: json(body),
    }),
};
