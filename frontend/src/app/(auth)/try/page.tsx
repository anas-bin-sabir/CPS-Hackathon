"use client";

import { ArrowRight, CircleAlert, Loader2, Stethoscope, UserPlus, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthBanner, AuthHeading, AuthShell, authLinkClass } from "@/components/auth/auth-shell";
import { SignInAside } from "@/components/auth/auth-visuals";
import { useDemoSession, type DemoRole } from "@/hooks/use-demo-session";
import { cn } from "@/lib/utils";

/** "Try as guest": pick a side of the app, or make a real account instead. */
export default function TryPage() {
  return (
    <AuthShell
      compact
      aside={<SignInAside />}
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className={authLinkClass}>
            Sign in
          </Link>
        </>
      }
    >
      <RolePicker />
    </AuthShell>
  );
}

const CHOICES: { role: DemoRole; icon: LucideIcon; title: string; text: string; points: string[] }[] = [
  {
    role: "patient",
    icon: UserRound,
    title: "Try as patient",
    text: "Describe how you feel by speaking, typing or tapping pictograms, in 12 languages.",
    points: ["Check the AI summary before it's shared", "See a sample doctor reply in History"],
  },
  {
    role: "doctor",
    icon: Stethoscope,
    title: "Try as doctor",
    text: "Open a clinic queue of patient summaries, urgent cases first.",
    points: ["Read each summary next to the patient's own words", "Send follow-up questions in their language"],
  },
];

function RolePicker() {
  const router = useRouter();
  const { busy, error, start } = useDemoSession();

  async function go(role: DemoRole) {
    // /login routes the new session to the right home screen.
    if (await start(role)) router.push("/login");
  }

  return (
    <>
      <AuthHeading compact title="Try TACIT" bold="as a guest" subtitle="No email or password. Choose a side to explore." />

      {error && (
        <AuthBanner tone="warning" icon={<CircleAlert size={18} aria-hidden />}>
          {error}
        </AuthBanner>
      )}

      <div className="grid gap-3">
        {CHOICES.map(({ role, icon: Icon, title, text, points }) => (
          <button
            key={role}
            type="button"
            onClick={() => go(role)}
            disabled={busy !== null}
            aria-busy={busy === role}
            className={cn(
              "group flex w-full items-start gap-4 rounded-3xl border border-line bg-surface p-4 text-start transition",
              "hover:border-primary hover:bg-tint active:scale-[0.99] disabled:opacity-60",
              "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
            )}
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-tint text-primary-strong">
              {busy === role ? <Loader2 size={22} className="animate-spin" aria-hidden /> : <Icon size={22} aria-hidden />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2 text-lg font-semibold text-ink">
                {busy === role ? "Starting…" : title}
                <ArrowRight size={18} aria-hidden className="shrink-0 text-primary-strong transition group-hover:translate-x-0.5 rtl:rotate-180" />
              </span>
              <span className="mt-1 block text-muted">{text}</span>
              <span className="mt-2 block space-y-0.5 text-sm text-muted">
                {points.map((p) => (
                  <span key={p} className="block">
                    · {p}
                  </span>
                ))}
              </span>
            </span>
          </button>
        ))}
      </div>

      <Link
        href="/register"
        className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full px-4 font-semibold text-primary-strong ring-1 ring-line transition hover:bg-tint focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <UserPlus size={18} aria-hidden /> Create an account instead
      </Link>
    </>
  );
}
