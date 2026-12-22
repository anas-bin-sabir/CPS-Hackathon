import type { ReactNode } from "react";
import { PatientBottomNav } from "@/components/patient/bottom-nav";
import { RequireRole } from "@/components/shared/require-role";

export default function PatientLayout({ children }: { children: ReactNode }) {
  return (
    <RequireRole roles={["patient"]}>
      {/* Bottom padding keeps content clear of the fixed nav. */}
      <div className="flex flex-1 flex-col pb-32">{children}</div>
      <PatientBottomNav />
    </RequireRole>
  );
}
