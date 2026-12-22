"use client";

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

function ResetPasswordForm() {
  // "checking" while Supabase reads the recovery link from the URL; "invalid" if no recovery session appears.
  const [state, setState] = useState<"checking" | "ready" | "invalid" | "done">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sb = getSupabase();
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) setState((s) => (s === "checking" ? "ready" : s));
    });
    // The link is processed on page load. If nothing arrives shortly, the link is missing, used, or expired.
    const timer = setTimeout(() => setState((s) => (s === "checking" ? "invalid" : s)), 4000);
    return () => {
      data.subscription.unsubscribe();
      clearTimeout(timer);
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
    const { error } = await sb.auth.updateUser({ password });
    if (error) {
      setBusy(false);
      setError(authErrorMessage(error));
      return;
    }
    // Sign out so the user signs in again with the new password.
    await sb.auth.signOut();
    setBusy(false);
    setState("done");
  }

  if (state === "checking") {
    return (
      <p role="status" className="flex min-h-40 items-center gap-2 text-muted">
        <Loader2 className="animate-spin" size={20} aria-hidden /> Checking your link…
      </p>
    );
  }

  if (state === "invalid") {
    return (
      <div>
        <AuthBanner tone="warning" icon={<CircleAlert size={20} aria-hidden />}>
          This reset link is invalid or has expired.
        </AuthBanner>
        <Link href="/forgot-password" className={cn(authPrimaryButtonClass, authCompactControl)}>
          Send a new link
        </Link>
      </div>
    );
  }

  if (state === "done") {
    return (
      <div>
        <AuthBanner tone="success" icon={<CircleCheck size={20} aria-hidden />}>
          Your password has been changed.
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
