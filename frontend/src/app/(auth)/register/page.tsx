"use client";

import { seedGuestHistory } from "@/hooks/use-demo-session";
import { Check, CircleAlert, HeartHandshake, Loader2, Stethoscope, UserPlus, UserRound, type LucideIcon } from "lucide-react";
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
import { SignUpAside } from "@/components/auth/auth-visuals";
import { GoogleButton } from "@/components/auth/google-button";
import { DoctorRequestSent } from "@/components/auth/doctor-request-sent";
import { ExistingSession } from "@/components/auth/existing-session";
import { RoleChoice } from "@/components/auth/role-choice";
import { markSignInIntent, rememberDoctorIntent, useAuthRedirect } from "@/hooks/use-auth-redirect";
import { PasswordInput } from "@/components/auth/password-input";
import { authErrorMessage } from "@/lib/auth-errors";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type AccountType = "patient" | "professional";

const ACCOUNT_TYPES: { value: AccountType; label: string; note: string; icon: LucideIcon }[] = [
  { value: "patient", label: "Patient", note: "Share how you feel", icon: HeartHandshake },
  { value: "professional", label: "Doctor", note: "Admin approves", icon: Stethoscope },
];

export default function RegisterPage() {
  return (
    <AuthShell
      reverse
      compact
      aside={<SignUpAside />}
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className={authLinkClass}>
            Sign in
          </Link>
        </>
      }
    >
      <SignUpForm />
    </AuthShell>
  );
}

function SignUpForm() {
  const auth = useAuthRedirect();
  const { doctorRequested, requestError, continueHome, redirecting } = auth;
  const [accountType, setAccountType] = useState<AccountType>("patient");
  const [form, setForm] = useState({ email: "", password: "" });
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState<"guest" | "email" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  function update(field: "email" | "password", value: string) {
    setError(null);
    setForm((f) => ({ ...f, [field]: value }));
  }

  const isProfessional = accountType === "professional";

  function checkAgreed() {
    if (agreed) return true;
    setError("Please confirm you'll only enter made-up information.");
    return false;
  }

  async function startAsGuest() {
    setError(null);
    if (!checkAgreed()) return;
    setBusy("guest");
    rememberDoctorIntent(false);
    markSignInIntent();
    const { error } = await getSupabase().auth.signInAnonymously();
    if (!error) await seedGuestHistory();
    setBusy(null);
    if (error) setError(authErrorMessage(error));
  }

  async function signUp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const email = form.email.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (form.password.length < 8) {
      setError("Please choose a password with at least 8 characters.");
      return;
    }
    if (!checkAgreed()) return;
    setBusy("email");
    rememberDoctorIntent(isProfessional);
    markSignInIntent();
    // With "Confirm email" off in Supabase, sign-up returns a session at once and sends no email.
    const { data, error } = await getSupabase().auth.signUp({ email, password: form.password });
    setBusy(null);
    if (error) setError(authErrorMessage(error));
    else if (!data.session) setNeedsConfirm(true);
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
    return (
      <p role="status" className="flex min-h-40 items-center gap-2 text-muted">
        <Loader2 className="animate-spin" size={20} aria-hidden /> Setting up your account…
      </p>
    );
  }

  if (needsConfirm) {
    return (
      <AuthBanner tone="warning" icon={<CircleAlert size={20} aria-hidden />}>
        We couldn&apos;t sign you in right away. If this email was used before email confirmation was turned off,
        that account isn&apos;t confirmed yet. Use a new email, or go back and tap Try as patient.
      </AuthBanner>
    );
  }

  return (
    <div>
      <AuthHeading compact title="Create your" bold="account." subtitle="A nickname is enough. No real name or health ID." />

      {error && (
        <AuthBanner tone="warning" icon={<CircleAlert size={20} aria-hidden />}>
          {error}
        </AuthBanner>
      )}

      <fieldset className="mb-4">
        <legend className="mb-2 text-sm font-semibold text-ink">I&apos;m signing up as a</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {ACCOUNT_TYPES.map(({ value, label, note, icon: Icon }) => (
            <label
              key={value}
              className={cn(
                "relative flex min-h-16 cursor-pointer items-center gap-2.5 rounded-2xl border-2 border-line bg-surface py-2 pe-8 ps-2.5 transition",
                "has-[:checked]:border-primary-strong has-[:checked]:bg-tint",
                "has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
              )}
            >
              <input
                type="radio"
                name="account_type"
                value={value}
                checked={accountType === value}
                onChange={() => {
                  setAccountType(value);
                  setError(null);
                }}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className="absolute end-2.5 top-1/2 hidden h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-primary-strong text-white peer-checked:flex"
              >
                <Check size={12} strokeWidth={3} />
              </span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint text-primary-strong">
                <Icon size={18} aria-hidden />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-sm font-semibold text-ink">{label}</span>
                <span className="block text-xs text-muted">{note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <form onSubmit={signUp} noValidate className="space-y-3">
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
          autoComplete="new-password"
          placeholder="Password (at least 8 characters)"
          minLength={8}
          compact
          value={form.password}
          onChange={(e) => update("password", e.target.value)}
        />

        <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm leading-snug text-muted">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => {
              setAgreed(e.target.checked);
              setError(null);
            }}
            className="h-6 w-6 shrink-0 accent-[var(--primary-strong)]"
          />
          <span>
            I understand this is a demo, and I&apos;ll only enter <span className="font-semibold text-ink">made-up</span>{" "}
            health information.
          </span>
        </label>

        <button type="submit" disabled={busy !== null} className={cn(authPrimaryButtonClass, authCompactControl)}>
          {busy === "email" ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <UserPlus size={18} aria-hidden />}
          {busy === "email" ? "Creating account…" : "Create account"}
        </button>
      </form>

      <div className="my-3 flex items-center gap-3 text-sm text-muted" aria-hidden>
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
      <GoogleButton
        busy={googleBusy}
        disabled={busy !== null}
        setBusy={setGoogleBusy}
        onError={setError}
        onStart={() => {
          setError(null);
          if (!checkAgreed()) return false;
          rememberDoctorIntent(isProfessional);
          return true;
        }}
      />

      {!isProfessional && (
        <>
          <button
            type="button"
            onClick={startAsGuest}
            disabled={busy !== null || googleBusy}
            className={cn(authSecondaryButtonClass, authCompactControl, "mt-3")}
          >
            {busy === "guest" ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <UserRound size={18} aria-hidden />}
            Try as patient
          </button>
        </>
      )}
      {isProfessional && (
        <p className="mt-3 text-sm text-muted">
          Doctors sign up with email and password, so an admin can review and approve the account.
        </p>
      )}
    </div>
  );
}
