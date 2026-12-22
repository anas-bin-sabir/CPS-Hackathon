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
import { GoogleButton } from "@/components/auth/google-button";
import { DoctorRequestSent } from "@/components/auth/doctor-request-sent";
import { ExistingSession } from "@/components/auth/existing-session";
import { RoleChoice } from "@/components/auth/role-choice";
import { markSignInIntent, useAuthRedirect } from "@/hooks/use-auth-redirect";
import { useDemoSession } from "@/hooks/use-demo-session";
import { PasswordInput } from "@/components/auth/password-input";
import { authErrorMessage } from "@/lib/auth-errors";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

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
  const auth = useAuthRedirect();
  const { doctorRequested, requestError, continueHome, redirecting, profileQuery } = auth;
  const [form, setForm] = useState({ email: "", password: "" });
  const [emailBusy, setEmailBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const demo = useDemoSession();
  const error = formError ?? demo.error;
  const busy = emailBusy ? "email" : demo.busy;
  const setError = (m: string | null) => {
    setFormError(m);
    if (m === null) demo.clearError();
  };

  function update(field: "email" | "password", value: string) {
    setError(null);
    setForm((f) => ({ ...f, [field]: value }));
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
    setEmailBusy(true);
    markSignInIntent();
    // Password sign-in sends no email, so Supabase's email limit never applies.
    const { error } = await getSupabase().auth.signInWithPassword({ email, password: form.password });
    setEmailBusy(false);
    if (error) setError(authErrorMessage(error));
  }

  if (auth.existingSession && auth.session && auth.profile) {
    return (
      <ExistingSession
        session={auth.session}
        profile={auth.profile}
        onContinue={auth.continueExisting}
        onSignOut={auth.signOutExisting}
        signingOut={auth.signingOut}
      />
    );
  }

  if (auth.needsRole) return <RoleChoice onChoose={auth.chooseRole} />;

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
        <div className="text-end">
          <Link href="/forgot-password" className={cn(authLinkClass, "inline-flex min-h-12 items-center text-sm")}>
            Forgot password?
          </Link>
        </div>
        <button type="submit" disabled={busy !== null} className={cn(authPrimaryButtonClass, authCompactControl)}>
          {busy === "email" ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <LogIn size={18} aria-hidden />}
          {busy === "email" ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div className="mt-3">
        <GoogleButton
          busy={googleBusy}
          disabled={busy !== null}
          setBusy={setGoogleBusy}
          onError={setError}
        />
      </div>

      <Divider label="or explore the demo" />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => demo.start("patient")}
          disabled={busy !== null || googleBusy}
          className={cn(authSecondaryButtonClass, authCompactControl, "px-3")}
        >
          {busy === "patient" ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <UserRound size={18} aria-hidden />}
          Try as patient
        </button>
        <button
          type="button"
          onClick={() => demo.start("doctor")}
          disabled={busy !== null || googleBusy}
          className={cn(authSecondaryButtonClass, authCompactControl, "px-3")}
        >
          {busy === "doctor" ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <Stethoscope size={18} aria-hidden />}
          Try as doctor
        </button>
      </div>
      <p className="mt-1.5 text-center text-sm text-muted">Shared demo accounts, no email needed.</p>
      <p className="mt-1.5 text-center text-sm text-muted">One tap, no email needed. Demo accounts only.</p>

    </div>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <div className="my-3 flex items-center gap-3 text-sm text-muted" aria-hidden>
      <span className="h-px flex-1 bg-line" /> {label} <span className="h-px flex-1 bg-line" />
    </div>
  );
}
