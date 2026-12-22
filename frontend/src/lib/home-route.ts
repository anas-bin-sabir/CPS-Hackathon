import type { Profile } from "@/types";

/** Where a signed-in user lands, based on their role. */
export function homeRouteFor(profile: Pick<Profile, "role" | "preferences">): string {
  switch (profile.role) {
    case "doctor":
      return "/dashboard";
    case "admin":
      return "/admin/dashboard";
    default:
      // No first-run questionnaire: patients (guests included) start on the main screen with
      // default settings (English, speaking first, normal text). They can change them in Settings.
      return "/communicate";
  }
}
