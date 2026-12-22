import { Suspense } from "react";
import { PatientSummarySkeleton } from "@/components/shared/skeletons";
import { ConfirmationView } from "./confirmation-view";

// Behind a sign-in check that runs in the browser (RequireRole), so the server never renders this
// page ahead of time. Opt out of instant-navigation validation; the route still prerenders its shell.
export const instant = false;

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<PatientSummarySkeleton progress page />}>
      <ConfirmationView />
    </Suspense>
  );
}
