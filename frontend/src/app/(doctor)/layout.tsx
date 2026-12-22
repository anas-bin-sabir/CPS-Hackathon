import { AppShell } from "@/components/shared/app-shell";
import { AppTopBar } from "@/components/shared/app-top-bar";
import { RequireRole } from "@/components/shared/require-role";

export default function DoctorLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["doctor"]}>
      <AppShell section="doctor" compactNav={<AppTopBar section="doctor" />}>
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </AppShell>
    </RequireRole>
  );
}
