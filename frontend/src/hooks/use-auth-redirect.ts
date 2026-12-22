"use client";

import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { homeRouteFor } from "@/lib/home-route";
import { useInvalidateProfile, useProfile } from "@/hooks/use-profile";
import { useSignOut } from "@/hooks/use-sign-out";

// Survives the round trip through the magic-link email (often opened in a new tab).
export const DOCTOR_INTENT_KEY = "tacit-doctor-request";

// Set right before the user starts a sign-in (password, sign-up, Google, demo). Only a sign-in
// started this way is forwarded to the app automatically. A session that already exists when the
// page opens (for example an old demo guest) is shown as a choice instead. sessionStorage survives
// the trip to Google and back in the same tab.
const SIGN_IN_INTENT_KEY = "tacit-sign-in-intent";

export function markSignInIntent() {
  try {
    sessionStorage.setItem(SIGN_IN_INTENT_KEY, "1");
  } catch {
    // Storage blocked: the user can still tap Continue on the "already signed in" screen.
  }
}

// Set when the user picked Patient or Doctor before signing in (the sign-up page). A brand-new
// account without it (for example Google on the sign-in page) is asked to choose first.
const ROLE_CHOSEN_KEY = "tacit-role-chosen";

export function rememberDoctorIntent(isProfessional: boolean) {
  if (isProfessional) localStorage.setItem(DOCTOR_INTENT_KEY, "1");
  else localStorage.removeItem(DOCTOR_INTENT_KEY);
  try {
    sessionStorage.setItem(ROLE_CHOSEN_KEY, "1");
  } catch {
    // Storage blocked: the user is asked to choose a role after signing in instead.
  }
}

function takeRoleChosen(): boolean {
  try {
    const set = sessionStorage.getItem(ROLE_CHOSEN_KEY) === "1";
    sessionStorage.removeItem(ROLE_CHOSEN_KEY);
    return set;
  } catch {
    return false;
  }
}

/** The account was created by this sign-in (first sign-in within two minutes of creation). */
function isNewAccount(session: Session): boolean {
  const created = Date.parse(session.user.created_at ?? "");
  const signedIn = Date.parse(session.user.last_sign_in_at ?? "");
  return Number.isFinite(created) && Number.isFinite(signedIn) && Math.abs(signedIn - created) < 120_000;
}

export type ChosenRole = "patient" | "doctor";

function takeSignInIntent(): boolean {
  try {
    const set = sessionStorage.getItem(SIGN_IN_INTENT_KEY) === "1";
    if (set) sessionStorage.removeItem(SIGN_IN_INTENT_KEY);
    return set;
  } catch {
    return false;
  }
}

/**
 * Sign-in and sign-up pages. After a sign-in the user just started: send a pending
 * healthcare-professional request, then route by role. If a session was already there when the
 * page opened, do nothing until the user taps Continue (`existingSession`) or signs out.
 */
export function useAuthRedirect() {
  const router = useRouter();
  const { session, profile, isLoading, query } = useProfile();
  const invalidateProfile = useInvalidateProfile();
  const { signOut, signingOut } = useSignOut();
  const [doctorRequested, setDoctorRequested] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [proceed, setProceed] = useState(false);
  const [existing, setExisting] = useState(false);
  const [needsRole, setNeedsRole] = useState(false);
  const decided = useRef(false);
  const handled = useRef(false);

  // Decide once, when the session is first known, whether this sign-in was started on purpose.
  useEffect(() => {
    if (isLoading || !session || !profile || decided.current) return;
    decided.current = true;
    // The intent flag lives in sessionStorage, an external store, so it has to be read in an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (takeSignInIntent()) setProceed(true);
    else setExisting(true);
  }, [isLoading, session, profile]);

  // After sign-out, forget the earlier decision so the next sign-in on this page is judged fresh.
  useEffect(() => {
    if (isLoading || session) return;
    decided.current = false;
    handled.current = false;
    /* eslint-disable react-hooks/set-state-in-effect */
    setExisting(false);
    setProceed(false);
    setNeedsRole(false);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isLoading, session]);

  const sendDoctorRequest = useCallback(() => {
    // Clear the flag after this one attempt. If it stayed set on failure, every later sign-in
    // would retry and show the same error again.
    localStorage.removeItem(DOCTOR_INTENT_KEY);
    api
      .requestDoctor()
      .then(() => invalidateProfile())
      .catch(() => setRequestError("We couldn't send your request. You can still continue as a patient."))
      .finally(() => setDoctorRequested(true));
  }, [invalidateProfile]);

  useEffect(() => {
    if (!proceed || !session || !profile || handled.current) return;
    handled.current = true;
    const roleChosen = takeRoleChosen();
    // A new account that never picked a role (Google on the sign-in page): ask before going on,
    // instead of silently making it a patient. Guests and existing accounts skip this.
    if (
      !roleChosen &&
      !session.user.is_anonymous &&
      isNewAccount(session) &&
      profile.role === "patient" &&
      !profile.requested_role
    ) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNeedsRole(true);
      return;
    }
    const wantsDoctor = localStorage.getItem(DOCTOR_INTENT_KEY) === "1";
    if (wantsDoctor && profile.role === "patient" && profile.requested_role !== "doctor") {
      sendDoctorRequest();
      return;
    }
    localStorage.removeItem(DOCTOR_INTENT_KEY);
    router.replace(homeRouteFor(profile));
  }, [proceed, session, profile, router, sendDoctorRequest]);

  /** Answer to the role question. Doctor sends an access request; an admin still has to approve it. */
  const chooseRole = useCallback(
    (role: ChosenRole) => {
      setNeedsRole(false);
      if (role === "doctor") sendDoctorRequest();
      else if (profile) router.replace(homeRouteFor(profile));
    },
    [profile, router, sendDoctorRequest],
  );

  const continueExisting = useCallback(() => {
    setExisting(false);
    setProceed(true);
  }, []);

  return {
    session,
    profile,
    profileQuery: query,
    doctorRequested,
    requestError,
    continueHome: () => profile && router.replace(homeRouteFor(profile)),
    /** Signed in before this page opened, and waiting for the user to choose. */
    existingSession: existing && !proceed,
    continueExisting,
    signOutExisting: signOut,
    signingOut,
    /** New account that must pick Patient or Doctor before continuing. */
    needsRole,
    chooseRole,
    /** Signed in on purpose and about to be redirected. */
    redirecting: proceed && !!session && !doctorRequested && !needsRole,
  };
}
