import { Suspense } from "react";
import { LoadingState } from "@/components/patient/page-states";
import { ConfirmationView } from "./confirmation-view";

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ConfirmationView />
    </Suspense>
  );
}
