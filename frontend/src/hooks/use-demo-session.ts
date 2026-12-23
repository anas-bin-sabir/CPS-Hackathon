"use client";

import { useState } from "react";
import { markSignInIntent, rememberDoctorIntent } from "@/hooks/use-auth-redirect";
import { api, ApiError } from "@/lib/api";
import { authErrorMessage } from "@/lib/auth-errors";
import { getSupabase } from "@/lib/supabase";

const NETWORK_ERROR = "Can't reach the server. Check your connection and try again.";

/** Sample history for a new guest patient. Best effort: the demo works without it. */
export async function seedGuestHistory(): Promise<void> {
  try {
    await api.demoPatientHistory();
  } catch {}
}

export type DemoRole = "patient" | "doctor";

/**
 * One-tap demo sign-in, shared by the landing page and the login page.
 * Resolves to true when a session was created; otherwise `error` holds a message to show.
 */
export function useDemoSession() {
  const [busy, setBusy] = useState<DemoRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(role: DemoRole): Promise<boolean> {
    setError(null);
    setBusy(role);
    rememberDoctorIntent(false);
    markSignInIntent();
    try {
      if (role === "patient") {
        const { error } = await getSupabase().auth.signInAnonymously();
        if (error) {
          setError(authErrorMessage(error));
          return false;
        }
        await seedGuestHistory();
      } else {
        // One-time token for the shared demo doctor. No email is sent.
        const { token_hash, type } = await api.demoDoctorSession();
        const { error } = await getSupabase().auth.verifyOtp({ token_hash, type });
        if (error) {
          setError(authErrorMessage(error));
          return false;
        }
      }
      return true;
    } catch (err) {
      if (role === "doctor" && err instanceof ApiError) {
        setError(
          err.status === 429
            ? "Too many attempts from this network. Please wait a minute and try again."
            : err.status === 404
              ? "The demo doctor isn't available right now. Please sign in with email and password."
              : "We couldn't start the demo doctor session. Please try again.",
        );
      } else {
        setError(NETWORK_ERROR);
      }
      return false;
    } finally {
      setBusy(null);
    }
  }

  return { busy, error, clearError: () => setError(null), start };
}
