import { Suspense } from "react";
import { LoadingState } from "@/components/shared/query-states";
import { PatientDetail } from "./patient-detail";

// The client component reads the id and ?summary= from the URL, so it sits in a Suspense boundary
// and the static shell shows the fallback.
export default function PatientDetailPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading patient…" />}>
      <PatientDetail />
    </Suspense>
  );
}
