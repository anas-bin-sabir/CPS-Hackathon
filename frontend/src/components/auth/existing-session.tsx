"use client";

import { ArrowRight, Loader2, LogOut } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { AuthHeading, authPrimaryButtonClass, authSecondaryButtonClass } from "@/components/auth/auth-shell";
import type { Profile } from "@/types";

function describe(session: Session, profile: Profile): string {
  const role = profile.role === "doctor" ? "doctor" : profile.role === "admin" ? "admin" : "patient";
  if (session.user.is_anonymous) return `a demo guest ${role}`;
  return `${session.user.email ?? profile.display_name} (${role})`;
}

/**
 * Shown on the sign-in and sign-up pages when a session already exists, such as an old demo guest.
 * The user chooses to continue or to sign out and use another account; nothing happens by itself.
 */
export function ExistingSession({
  session,
  profile,
  onContinue,
  onSignOut,
  signingOut,
}: {
  session: Session;
  profile: Profile;
  onContinue: () => void;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  return (
    <div>
      <AuthHeading compact title="You're already" bold="signed in." subtitle={`This browser is signed in as ${describe(session, profile)}.`} />
      <div className="space-y-3">
        <button type="button" onClick={onContinue} disabled={signingOut} className={authPrimaryButtonClass}>
          Continue <ArrowRight size={18} aria-hidden />
        </button>
        <button type="button" onClick={onSignOut} disabled={signingOut} className={authSecondaryButtonClass}>
          {signingOut ? <Loader2 className="animate-spin" size={18} aria-hidden /> : <LogOut size={18} aria-hidden />}
          Sign out and use another account
        </button>
      </div>
    </div>
  );
}
