import type { Profile } from "@/types";

/** Where a signed-in user lands, based on their role and whether they have finished onboarding. */
export function homeRouteFor(profile: Pick<Profile, "role" | "preferences">): string {
  switch (profile.role) {
    case "doctor":
      return "/dashboard";
    case "admin":
      return "/admin/dashboard";
    default: {
      const prefs = profile.preferences ?? {};
      return Object.keys(prefs).length === 0 ? "/onboarding" : "/communicate";
    }
  }
}
