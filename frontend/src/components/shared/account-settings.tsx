"use client";

import { Loader2, LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { useInvalidateProfile, useProfile } from "@/hooks/use-profile";
import { useSignOut } from "@/hooks/use-sign-out";
import { api, ApiError } from "@/lib/api";
import { UserAvatar, avatarUrlFrom } from "./user-avatar";
import type { Profile } from "@/types";

const ROLE_LABEL: Record<Profile["role"], string> = { patient: "Patient", doctor: "Doctor", admin: "Administrator" };
const NAME_MAX = 40;

/** Settings for doctor and admin accounts: the name others see, sign-in details, and sign out. */
export function AccountSettings() {
  const { session, profile } = useProfile();
  // RequireRole only renders this once the profile is loaded.
  return profile ? (
    <AccountSettingsInner profile={profile} email={session?.user.email ?? null} avatar={avatarUrlFrom(session)} />
  ) : null;
}

function AccountSettingsInner({ profile, email, avatar }: { profile: Profile; email: string | null; avatar: string | null }) {
  const invalidateProfile = useInvalidateProfile();
  const { signOut, signingOut } = useSignOut();
  const [name, setName] = useState(profile.display_name ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = name.trim();
  const unchanged = trimmed === (profile.display_name ?? "");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!trimmed) {
      setError("Enter a display name.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.updateMe({ display_name: trimmed });
      await invalidateProfile();
      toast.success("Saved");
    } catch (err) {
      setError(
        err instanceof ApiError && (err.status === 401 || err.status === 422)
          ? err.message
          : err instanceof ApiError
            ? "We couldn't save your name. Please try again."
            : "Can't reach the server. Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">Settings</h1>

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-4">
          <UserAvatar name={profile.display_name} src={avatar} size={64} />
          <div>
            <h2 className="text-lg font-semibold text-ink">Profile</h2>
            <p className="text-sm text-muted">
              {avatar ? "Photo from your Google account. Only you see it." : "Sign in with Google to show your Google photo here."}
            </p>
          </div>
        </div>
        <label htmlFor="display_name" className="mt-4 block text-sm font-medium text-ink">
          Display name
        </label>
        <p id="display_name-note" className="mt-1 text-sm text-muted">
          The name other TACIT users see. A name or title is enough.
        </p>
        <Input
          id="display_name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={NAME_MAX}
          autoComplete="nickname"
          aria-invalid={!!error}
          aria-describedby="display_name-note display_name-error"
          className="mt-3"
        />
        <p id="display_name-error" role="alert" className="mt-2 text-sm font-medium text-destructive">
          {error}
        </p>
        <button
          type="submit"
          disabled={saving || unchanged}
          className="mt-2 inline-flex h-12 items-center gap-2 rounded-full bg-primary-strong px-6 text-sm font-semibold text-white transition hover:bg-primary disabled:opacity-60"
        >
          {saving ? <Loader2 size={18} aria-hidden className="animate-spin" /> : null}
          Save changes
        </button>
      </form>

      <section aria-labelledby="account-heading" className="rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
        <h2 id="account-heading" className="text-lg font-semibold text-ink">
          Account
        </h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted">Email</dt>
            <dd className="mt-1 break-all font-medium text-ink">{email ?? "Not set"}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Role</dt>
            <dd className="mt-1 font-medium text-ink">{ROLE_LABEL[profile.role]}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-muted">Only an administrator can change an account&apos;s role.</p>
        <button
          type="button"
          onClick={() => void signOut()}
          disabled={signingOut}
          className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-tint px-5 text-sm font-semibold text-destructive transition hover:bg-line disabled:opacity-60"
        >
          {signingOut ? <Loader2 size={18} aria-hidden className="animate-spin" /> : <LogOut size={18} aria-hidden />}
          Sign out
        </button>
      </section>
    </div>
  );
}
