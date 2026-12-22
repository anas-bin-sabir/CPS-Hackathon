"use client";

import { CircleAlert, CircleCheck, Loader2, Mail } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  AuthBanner,
  AuthHeading,
  AuthShell,
  authCompactControl,
  authInputClass,
  authLinkClass,
  authPrimaryButtonClass,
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

  async function submit(e: FormEvent) {
    e.preventDefault();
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
    if (error) setError(authErrorMessage(error));
    else setSent(true);
  }

  if (sent) {
    return (
      <div>
        <AuthHeading compact title="Check your" bold="email." subtitle="We sent a link if an account exists for that address." />
        <AuthBanner tone="success" icon={<CircleCheck size={20} aria-hidden />}>
          Open the link in the email to choose a new password. It can take a minute to arrive, so check your spam folder too.
        </AuthBanner>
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
        <button type="submit" disabled={busy} className={cn(authPrimaryButtonClass, authCompactControl)}>
          {busy ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <Mail size={18} aria-hidden />}
          {busy ? "Sending…" : "Send reset link"}
        </button>
      </form>
    </div>
  );
}
