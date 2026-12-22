"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { homeRouteFor } from "@/lib/home-route";
import { useProfile } from "@/hooks/use-profile";
import { AppFrameSkeleton } from "@/components/shared/skeletons";
import { useT } from "@/i18n";
import type { Role } from "@/types";

/**
 * Client-side gate for a route group. This is for UX only: the real protection is RLS on reads
 * and role checks in FastAPI on writes.
 */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const router = useRouter();
  const { session, profile, isLoading } = useProfile();
  // Patient areas show the loading line in the patient's language; doctor and admin areas stay English.
  const t = useT(roles.includes("patient") ? undefined : "en");

  useEffect(() => {
    if (isLoading) return;
    if (!session) router.replace("/login");
    else if (profile && !roles.includes(profile.role)) router.replace(homeRouteFor(profile));
  }, [isLoading, session, profile, roles, router]);

  if (isLoading || !profile || !roles.includes(profile.role)) {
    // A placeholder of the signed-in frame, so the first paint already looks like the app.
    return <AppFrameSkeleton label={t("common.loading")} patient={roles.includes("patient")} />;
  }
  if (profile.role === "doctor" && !profile.approved) {
    return (
      <div className="mx-auto max-w-md p-10 text-center text-ink">
        <h1 className="text-2xl font-semibold">Waiting for approval</h1>
        <p className="mt-2 text-muted">An administrator needs to approve your doctor account first.</p>
      </div>
    );
  }
  return <>{children}</>;
}
