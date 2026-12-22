"use client";

import { CircleAlert, Loader2, LogIn, Stethoscope, UserRound } from "lucide-react";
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
  authSecondaryButtonClass,
} from "@/components/auth/auth-shell";
import { SignInAside } from "@/components/auth/auth-visuals";
import { DoctorRequestSent } from "@/components/auth/doctor-request-sent";
import { rememberDoctorIntent, useAuthRedirect } from "@/hooks/use-auth-redirect";
import { PasswordInput } from "@/components/auth/password-input";
import { api, ApiError } from "@/lib/api";
import { authErrorMessage } from "@/lib/auth-errors";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

const NETWORK_ERROR = "Can't reach the server. Check your connection and try again.";

export default function LoginPage() {
  return (
    <AuthShell
      compact
      aside={<SignInAside />}
      footer={
        <>
          New to TACIT?{" "}
          <Link href="/register" className={authLinkClass}>
            Create an account
          </Link>
        </>
      }
    >
      <SignInForm />
    </AuthShell>
  );
}

function SignInForm() {
  const { doctorRequested, requestError, continueHome, redirecting, profileQuery } = useAuthRedirect();
  const [form, setForm] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState<"patient" | "doctor" | "email" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function update(field: "email" | "password", value: string) {
    setError(null);
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function tryAsPatient() {
    setError(null);
    setBusy("patient");
    rememberDoctorIntent(false);
    try {
      const { error } = await getSupabase().auth.signInAnonymously();
      if (error) setError(authErrorMessage(error));
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(null);
    }
  }

  async function tryAsDoctor() {
    setError(null);
    setBusy("doctor");
    rememberDoctorIntent(false);
    try {
      // One-time token for the shared demo doctor. No email is sent.
      const { token_hash, type } = await api.demoDoctorSession();
      const { error } = await getSupabase().auth.verifyOtp({ token_hash, type });
      if (error) setError(authErrorMessage(error));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 429
            ? "Too many attempts from this network. Please wait a minute and try again."
            : err.status === 404
              ? "The demo doctor isn't available right now. Please sign in with email and password."
              : "We couldn't start the demo doctor session. Please try again."
          : NETWORK_ERROR,
      );
    } finally {
      setBusy(null);
    }
  }

  async function signIn(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const email = form.email.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!form.password) {
      setError("Please enter your password.");
      return;
    }
    setBusy("email");
    // Password sign-in sends no email, so Supabase's email limit never applies.
    const { error } = await getSupabase().auth.signInWithPassword({ email, password: form.password });
    setBusy(null);
    if (error) setError(authErrorMessage(error));
  }

  if (doctorRequested) return <DoctorRequestSent error={requestError} onContinue={continueHome} />;

  if (redirecting) {
    return profileQuery.isError ? (
      <div>
        <AuthBanner tone="warning" icon={<CircleAlert size={20} aria-hidden />}>
          We couldn&apos;t load your account.
        </AuthBanner>
        <button type="button" onClick={() => profileQuery.refetch()} className={authPrimaryButtonClass}>
          Try again
        </button>
      </div>
    ) : (
      <p role="status" className="flex min-h-40 items-center gap-2 text-muted">
        <Loader2 className="animate-spin" size={20} aria-hidden /> Signing you in…
      </p>
    );
  }

  return (
    <div>
      <AuthHeading compact title="Welcome" bold="back." subtitle="Sign in to tell your doctor how you feel, your way." />

      {error && (
        <AuthBanner tone="warning" icon={<CircleAlert size={20} aria-hidden />}>
          {error}
        </AuthBanner>
      )}

      <form onSubmit={signIn} noValidate className="space-y-3">
        <label htmlFor="email" className="sr-only">
          Email address
        </label>
        <input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="Email address"
          value={form.email}
          onChange={(e) => update("email", e.target.value)}
          className={cn(authInputClass, authCompactControl)}
        />
        <label htmlFor="password" className="sr-only">
          Password
        </label>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          placeholder="Password"
          compact
          value={form.password}
          onChange={(e) => update("password", e.target.value)}
        />
        <button type="submit" disabled={busy !== null} className={cn(authPrimaryButtonClass, authCompactControl)}>
          {busy === "email" ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <LogIn size={18} aria-hidden />}
          {busy === "email" ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <Divider />

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={tryAsPatient}
          disabled={busy !== null}
          className={cn(authSecondaryButtonClass, authCompactControl, "px-3")}
        >
          {busy === "patient" ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <UserRound size={18} aria-hidden />}
          Try as patient
        </button>
        <button
          type="button"
          onClick={tryAsDoctor}
          disabled={busy !== null}
          className={cn(authSecondaryButtonClass, authCompactControl, "px-3")}
        >
          {busy === "doctor" ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <Stethoscope size={18} aria-hidden />}
          Try as doctor
        </button>
      </div>
      <p className="mt-1.5 text-center text-sm text-muted">One tap, no email needed. Demo accounts only.</p>
    </div>
  );
}

function Divider() {
  return (
    <div className="my-3 flex items-center gap-3 text-sm text-muted" aria-hidden>
      <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
    </div>
  );
}
