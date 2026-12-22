import type { ReactNode } from "react";
import { PatientBottomNav } from "@/components/patient/bottom-nav";
import { PatientTopNav } from "@/components/patient/top-nav";
import { RequireRole } from "@/components/shared/require-role";

export default function PatientLayout({ children }: { children: ReactNode }) {
  return (
    <RequireRole roles={["patient"]}>
      {/* Phones: fixed bottom bar. Tablets and laptops (md+): sticky top tabs. */}
      <PatientTopNav />
      {/* Bottom padding keeps content clear of the fixed bottom bar, which only shows below md. */}
      <div className="flex flex-1 flex-col pb-32 md:pb-10">{children}</div>
      <PatientBottomNav />
    </RequireRole>
  );
}
