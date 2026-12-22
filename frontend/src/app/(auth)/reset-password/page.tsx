"use client";

import type { AuthError } from "@supabase/supabase-js";
import { CircleAlert, CircleCheck, KeyRound, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  AuthBanner,
  AuthHeading,
  AuthShell,
  authCompactControl,
  authLinkClass,
  authPrimaryButtonClass,
} from "@/components/auth/auth-shell";
import { SignInAside } from "@/components/auth/auth-visuals";
import { PasswordInput } from "@/components/auth/password-input";
import { authErrorMessage } from "@/lib/auth-errors";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

/**
 * What the reset link put in the URL. Read when this module loads, before supabase-js processes
 * the link and clears the hash, so link errors are never lost.
 *
 * Supported links:
 * - `?token_hash=…&type=recovery` (recommended email template). The token is only used when the
 *   user submits the form, so email apps that open links to scan them can't use it up.
 * - `#access_token=…&type=recovery` (Supabase's default template). supabase-js turns it into a
 *   session on page load.
 * - `#error_code=…` or `?error_code=…` when Supabase rejected the link.
 */
type LinkInfo =
  | { kind: "token_hash"; tokenHash: string }
  | { kind: "session" }
  | { kind: "error"; code: string; description: string }
  | { kind: "none" };

function readLink(): LinkInfo {
  if (typeof window === "undefined") return { kind: "none" };
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const get = (k: string) => query.get(k) ?? hash.get(k);

  const errorCode = get("error_code") ?? get("error");
  if (errorCode) return { kind: "error", code: errorCode, description: get("error_description") ?? "" };

  const tokenHash = query.get("token_hash");
  if (tokenHash && (query.get("type") ?? "recovery") === "recovery") return { kind: "token_hash", tokenHash };

  if (hash.get("access_token")) return { kind: "session" };
  return { kind: "none" };
}

const INITIAL_LINK = readLink();

function linkErrorMessage(code: string): string {
  if (code === "otp_expired" || code === "access_denied") {
    return "This reset link was already used or has expired. Each new reset email replaces the earlier link, and some email apps open links to scan them. Request a new link and open only the newest email.";
  }
  return "This reset link isn't valid. Please request a new one.";
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      compact
      aside={<SignInAside />}
      footer={
        <Link href="/login" className={authLinkClass}>
          Back to sign in
        </Link>
      }
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}

type State = { step: "checking" } | { step: "ready" } | { step: "invalid"; message: string } | { step: "done" };

function ResetPasswordForm() {
  const [state, setState] = useState<State>({ step: "checking" });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const link = INITIAL_LINK;
    const decide = (next: State) => !cancelled && setState(next);

    if (link.kind === "error") {
      decide({ step: "invalid", message: linkErrorMessage(link.code) });
    } else if (link.kind === "token_hash") {
      decide({ step: "ready" });
    } else {
      // getSession waits until supabase-js has finished reading the link, however long that takes.
      const sb = getSupabase();
      const { data: sub } = sb.auth.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY") decide({ step: "ready" });
      });
      sb.auth.getSession().then(({ data }) => {
        if (data.session && link.kind === "session") decide({ step: "ready" });
        else if (link.kind === "none")
          decide({ step: "invalid", message: "Open this page from the link in your password reset email." });
        else decide({ step: "invalid", message: linkErrorMessage("otp_expired") });
      });
      return () => {
        cancelled = true;
        sub.subscription.unsubscribe();
      };
    }
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Please choose a password with at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    const sb = getSupabase();
    try {
      if (INITIAL_LINK.kind === "token_hash") {
        const { error } = await sb.auth.verifyOtp({ token_hash: INITIAL_LINK.tokenHash, type: "recovery" });
        if (error) {
          setState({ step: "invalid", message: linkErrorMessage(error.code ?? "otp_expired") });
          return;
        }
      }
      const { error } = await sb.auth.updateUser({ password });
      if (error) {
        if (error.code === "session_not_found" || error.name === "AuthSessionMissingError") {
          setState({ step: "invalid", message: linkErrorMessage("otp_expired") });
        } else {
          setError(authErrorMessage(error as AuthError));
        }
        return;
      }
      // Sign out so the user signs in again with the new password.
      await sb.auth.signOut();
      setState({ step: "done" });
    } finally {
      setBusy(false);
    }
  }

  if (state.step === "checking") {
    return (
      <p role="status" className="flex min-h-40 items-center gap-2 text-muted">
        <Loader2 className="animate-spin" size={20} aria-hidden /> Checking your link…
      </p>
    );
  }

  if (state.step === "invalid") {
    return (
      <div>
        <AuthBanner tone="warning" icon={<CircleAlert size={20} aria-hidden />}>
          {state.message}
        </AuthBanner>
        <Link href="/forgot-password" className={cn(authPrimaryButtonClass, authCompactControl)}>
          Send a new link
        </Link>
      </div>
    );
  }

  if (state.step === "done") {
    return (
      <div>
        <AuthBanner tone="success" icon={<CircleCheck size={20} aria-hidden />}>
          Your password has been changed. Sign in with your new password.
        </AuthBanner>
        <Link href="/login" className={cn(authPrimaryButtonClass, authCompactControl)}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <AuthHeading compact title="Choose a new" bold="password." subtitle="Use at least 8 characters." />

      {error && (
        <AuthBanner tone="warning" icon={<CircleAlert size={20} aria-hidden />}>
          {error}
        </AuthBanner>
      )}

      <form onSubmit={submit} noValidate className="space-y-3">
        <label htmlFor="new-password" className="sr-only">
          New password
        </label>
        <PasswordInput
          id="new-password"
          autoComplete="new-password"
          placeholder="New password"
          compact
          value={password}
          onChange={(e) => {
            setError(null);
            setPassword(e.target.value);
          }}
        />
        <label htmlFor="confirm-password" className="sr-only">
          Confirm new password
        </label>
        <PasswordInput
          id="confirm-password"
          autoComplete="new-password"
          placeholder="Confirm new password"
          compact
          value={confirm}
          onChange={(e) => {
            setError(null);
            setConfirm(e.target.value);
          }}
        />
        <button type="submit" disabled={busy} className={cn(authPrimaryButtonClass, authCompactControl)}>
          {busy ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <KeyRound size={18} aria-hidden />}
          {busy ? "Saving…" : "Update password"}
        </button>
      </form>
    </div>
  );
}
