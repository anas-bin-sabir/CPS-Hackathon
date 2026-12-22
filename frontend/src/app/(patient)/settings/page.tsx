import { PatientSignOutButton } from "@/components/patient/sign-out-button";
import { SettingsForm } from "../../(auth)/onboarding/onboarding-view";

// Behind a sign-in check that runs in the browser (RequireRole), like the other patient pages.
export const instant = false;

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <SettingsForm />
      {/* Also in the account menu; kept here on phones, where Settings is the usual place to look. */}
      <PatientSignOutButton className="mt-8 w-full md:hidden" />
    </main>
  );
}
