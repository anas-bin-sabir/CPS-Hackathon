"use client";

import { CircleAlert, CircleCheck, Loader2, Mail } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  AuthBanner,
  AuthHeading,
  AuthShell,
  authCompactControl,
  authInputClass,
  authLinkClass,
  authPrimaryButtonClass,
  authSecondaryButtonClass,
} from "@/components/auth/auth-shell";
import { SignInAside } from "@/components/auth/auth-visuals";
import { authErrorMessage } from "@/lib/auth-errors";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export default function ForgotPasswordPage() {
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
      <ForgotPasswordForm />
    </AuthShell>
  );
}

function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  // Supabase allows one reset email per address per minute, and each new email replaces the
  // earlier link. A visible wait stops repeat taps that would hit the limit or break the old link.
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function send() {
    setError(null);
    const value = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setError("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    const { error } = await getSupabase().auth.resetPasswordForEmail(value, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) {
      setError(authErrorMessage(error));
      if (error.status === 429) setCooldown(60);
      return;
    }
    setSent(true);
    setCooldown(60);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void send();
  }

  if (sent) {
    return (
      <div>
        <AuthHeading compact title="Check your" bold="email." subtitle="We sent a link if an account exists for that address." />
        {error && (
          <AuthBanner tone="warning" icon={<CircleAlert size={20} aria-hidden />}>
            {error}
          </AuthBanner>
        )}
        <AuthBanner tone="success" icon={<CircleCheck size={20} aria-hidden />}>
          Open the link in the newest email to choose a new password. It can take a minute to arrive, so check your spam
          folder too. Requesting another email makes earlier links stop working.
        </AuthBanner>
        <button
          type="button"
          onClick={() => void send()}
          disabled={busy || cooldown > 0}
          className={cn(authSecondaryButtonClass, authCompactControl)}
        >
          {busy ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <Mail size={18} aria-hidden />}
          {cooldown > 0 ? `Send again in ${cooldown}s` : "Send again"}
        </button>
      </div>
    );
  }

  return (
    <div>
      <AuthHeading compact title="Forgot your" bold="password?" subtitle="Enter your email and we'll send you a reset link." />

      {error && (
        <AuthBanner tone="warning" icon={<CircleAlert size={20} aria-hidden />}>
          {error}
        </AuthBanner>
      )}

      <form onSubmit={submit} noValidate className="space-y-3">
        <label htmlFor="email" className="sr-only">
          Email address
        </label>
        <input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => {
            setError(null);
            setEmail(e.target.value);
          }}
          className={cn(authInputClass, authCompactControl)}
        />
        <button type="submit" disabled={busy || cooldown > 0} className={cn(authPrimaryButtonClass, authCompactControl)}>
          {busy ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <Mail size={18} aria-hidden />}
          {busy ? "Sending…" : cooldown > 0 ? `Try again in ${cooldown}s` : "Send reset link"}
        </button>
      </form>
    </div>
  );
}
