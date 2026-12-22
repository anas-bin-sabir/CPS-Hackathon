import { Suspense } from "react";
import { PatientSummarySkeleton } from "@/components/shared/skeletons";
import { SymptomsView } from "./symptoms-view";

// Behind a sign-in check that runs in the browser (RequireRole), so the server never renders this
// page ahead of time. Opt out of instant-navigation validation; the route still prerenders its shell.
export const instant = false;

export default function SymptomsPage() {
  return (
    <Suspense fallback={<PatientSummarySkeleton page />}>
      <SymptomsView />
    </Suspense>
  );
}
