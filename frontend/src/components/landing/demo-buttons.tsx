"use client";

import { ArrowRight, Loader2, Stethoscope } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useDemoSession, type DemoRole } from "@/hooks/use-demo-session";
import { cn } from "@/lib/utils";

const primary =
  "inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-primary-strong px-7 font-semibold text-white shadow-md shadow-primary-strong/20 transition hover:bg-primary active:scale-[0.98] disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";
const secondary =
  "inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-surface px-7 font-semibold text-ink ring-1 ring-line transition hover:bg-tint active:scale-[0.98] disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Starts a demo session straight from the landing page, then hands over to /login's role redirect. */
export function DemoButtons({ className }: { className?: string }) {
  const router = useRouter();
  const { busy, start } = useDemoSession();

  async function go(role: DemoRole) {
    const ok = await start(role);
    if (ok) router.push("/login");
    else toast.error("We couldn't start the demo. Please try again or use the sign-in page.");
  }

  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      <button type="button" onClick={() => go("patient")} disabled={busy !== null} className={primary}>
        {busy === "patient" ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null}
        Try as patient
        {busy === "patient" ? null : <ArrowRight size={18} aria-hidden />}
      </button>
      <button type="button" onClick={() => go("doctor")} disabled={busy !== null} className={secondary}>
        {busy === "doctor" ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Stethoscope size={18} aria-hidden />}
        Try as doctor
      </button>
    </div>
  );
}

/** Compact "Try as guest" button for the site header. */
export function GuestHeaderButton() {
  const router = useRouter();
  const { busy, start } = useDemoSession();
  return (
    <button
      type="button"
      disabled={busy !== null}
      onClick={async () => {
        if (await start("patient")) router.push("/login");
        else toast.error("We couldn't start the demo. Please try again or use the sign-in page.");
      }}
      className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary-strong px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary active:scale-[0.98] disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
      Try as guest {busy ? null : <ArrowRight size={16} aria-hidden />}
    </button>
  );
}
