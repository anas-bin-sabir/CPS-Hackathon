import { PatientSignOutButton } from "@/components/patient/sign-out-button";
import { SettingsForm } from "../../(auth)/onboarding/onboarding-view";

// Behind a sign-in check that runs in the browser (RequireRole), like the other patient pages.
export const instant = false;

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <SettingsForm />
      {/* Phones have no header, so sign out lives here. Tablets and laptops use the account menu. */}
      <PatientSignOutButton className="mt-8 w-full md:hidden" />
    </main>
  );
}
