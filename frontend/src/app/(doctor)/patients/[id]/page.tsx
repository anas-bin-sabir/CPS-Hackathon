import { Suspense } from "react";
import { LoadingState } from "@/components/shared/query-states";
import { PatientDetail } from "./patient-detail";

// Behind a sign-in check that runs in the browser (RequireRole), so the server never renders this
// page ahead of time. Opt out of instant-navigation validation; the route still prerenders its shell.
export const instant = false;

// The client component reads the id and ?summary= from the URL, so it sits in a Suspense boundary
// and the static shell shows the fallback.
export default function PatientDetailPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading patient…" />}>
      <PatientDetail />
    </Suspense>
  );
}
