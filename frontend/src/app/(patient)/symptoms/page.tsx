import { Suspense } from "react";
import { LoadingState } from "@/components/patient/page-states";
import { SymptomsView } from "./symptoms-view";

export default function SymptomsPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <SymptomsView />
    </Suspense>
  );
}
