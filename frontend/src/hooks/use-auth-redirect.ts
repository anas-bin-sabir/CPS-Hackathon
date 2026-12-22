"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { homeRouteFor } from "@/lib/home-route";
import { useInvalidateProfile, useProfile } from "@/hooks/use-profile";

// Survives the round trip through the magic-link email (often opened in a new tab).
export const DOCTOR_INTENT_KEY = "tacit-doctor-request";

export function rememberDoctorIntent(isProfessional: boolean) {
  if (isProfessional) localStorage.setItem(DOCTOR_INTENT_KEY, "1");
  else localStorage.removeItem(DOCTOR_INTENT_KEY);
}

/**
 * Once a user is signed in: send a pending healthcare-professional request, then route by role.
 * Shared by the sign-in and sign-up pages.
 */
export function useAuthRedirect() {
  const router = useRouter();
  const { session, profile, isLoading, query } = useProfile();
  const invalidateProfile = useInvalidateProfile();
  const [doctorRequested, setDoctorRequested] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    if (isLoading || !session || !profile || handled.current) return;
    handled.current = true;
    const wantsDoctor = localStorage.getItem(DOCTOR_INTENT_KEY) === "1";
    if (wantsDoctor && profile.role === "patient" && profile.requested_role !== "doctor") {
      api
        .requestDoctor()
        .then(() => {
          localStorage.removeItem(DOCTOR_INTENT_KEY);
          invalidateProfile();
        })
        .catch(() => setRequestError("We couldn't send your request. You can still continue as a patient."))
        .finally(() => setDoctorRequested(true));
      return;
    }
    localStorage.removeItem(DOCTOR_INTENT_KEY);
    router.replace(homeRouteFor(profile));
  }, [isLoading, session, profile, router, invalidateProfile]);

  return {
    session,
    profile,
    profileQuery: query,
    doctorRequested,
    requestError,
    continueHome: () => profile && router.replace(homeRouteFor(profile)),
    /** Signed in and about to be redirected. */
    redirecting: !!session && !doctorRequested,
  };
}
