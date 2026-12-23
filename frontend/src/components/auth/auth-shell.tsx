import Link from "next/link";
import type { ReactNode } from "react";
import { DemoNotice } from "@/components/shared/demo-notice";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { ApiWarmUp } from "@/components/shared/api-warm-up";
import { cn } from "@/lib/utils";

/**
 * Split-card layout shared by the auth pages: a form panel with the brand at the top and a
 * footer pinned to the bottom, plus a royal-blue panel with a visual and two callouts.
 * The blue panel is hidden on phones so the form comes first.
 */
export function AuthShell({
  children,
  footer,
  aside,
  reverse = false,
  wide = false,
  compact = false,
}: {
  children: ReactNode;
  footer?: ReactNode;
  aside: ReactNode;
  /** Put the blue panel on the start side (used by the sign-up page). */
  reverse?: boolean;
  /** Wider form column, for longer forms such as onboarding. */
  wide?: boolean;
  /** Tighter spacing so a longer form fits on one screen without scrolling. */
  compact?: boolean;
}) {
  return (
    <main className={cn("flex flex-1 items-start justify-center p-3 md:items-center", compact ? "sm:p-4 md:p-5" : "sm:p-6 md:p-8")}>
      <div
        className={cn(
          "flex w-full max-w-5xl flex-col gap-2 overflow-hidden rounded-[2rem] border border-line bg-surface p-2 shadow-xl shadow-primary/5 md:flex-row",
          reverse && "md:flex-row-reverse",
        )}
      >
        <div
          className={cn(
            "relative flex flex-col px-5 sm:px-8 md:px-12",
            compact ? "py-6 md:py-7" : "min-h-[32rem] py-7 md:py-10",
            wide ? "md:flex-[1.4]" : "flex-1",
          )}
        >
          {/* Labelled in the patient's language once they have one (onboarding); English before sign-in. */}
          <ThemeToggle translate className="absolute end-3 top-3" />
          <ApiWarmUp />
          <AuthBrand compact={compact} />
          <div className={cn("w-full md:mx-0", wide ? "max-w-xl" : "max-w-md")}>{children}</div>
          {/* Sign-up, sign-in and onboarding: people may type personal details here. */}
          <DemoNotice force className={cn("mt-4 w-full rounded-2xl border-0 md:mx-0", wide ? "max-w-xl" : "max-w-md")} />
          {footer && (
            <div className={cn("mt-auto text-center text-muted md:text-start", compact ? "pt-5" : "pt-8")}>{footer}</div>
          )}
        </div>

        <aside
          aria-hidden
          className={cn(
            "relative hidden flex-1 flex-col justify-between gap-6 overflow-hidden rounded-[1.6rem] bg-primary text-white md:flex",
            compact ? "p-7" : "p-8",
            wide && "md:sticky md:top-8 md:max-h-[calc(100vh-4rem)] md:self-start md:min-h-[36rem]",
          )}
        >
          {/* soft glow, like the reference's blurred highlights */}
          <div className="pointer-events-none absolute -end-16 -top-16 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -start-10 h-72 w-72 rounded-full bg-primary-strong/60 blur-3xl" />
          {aside}
        </aside>
      </div>
    </main>
  );
}

export function AuthBrand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex min-h-12 items-center gap-2 self-start rounded-full text-2xl font-bold tracking-tight text-ink",
        compact ? "mb-4" : "mb-10",
      )}
    >
      TACIT
      <span className="rounded-full bg-tint px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-primary-strong">
        Demo
      </span>
    </Link>
  );
}

export function AuthHeading({
  title,
  bold,
  subtitle,
  compact = false,
}: {
  title: string;
  bold: string;
  subtitle: string;
  compact?: boolean;
}) {
  return (
    <>
      <h1
        className={cn(
          "font-light leading-tight tracking-tight text-ink",
          compact ? "text-3xl md:text-4xl" : "text-4xl md:text-5xl",
        )}
      >
        {title} <span className="font-bold">{bold}</span>
      </h1>
      <p className={cn("text-muted", compact ? "mb-4 mt-2" : "mb-6 mt-3")}>{subtitle}</p>
    </>
  );
}

/** Status banner. Tone is shown by an icon and text, not color alone. */
export function AuthBanner({
  tone,
  icon,
  children,
}: {
  tone: "success" | "warning";
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "warning" ? "alert" : "status"}
      className={cn(
        "mb-4 flex items-start gap-3 rounded-2xl border px-4 py-3 font-medium",
        tone === "success" ? "border-success/25 bg-success/10 text-success" : "border-warning/25 bg-warning/10 text-warning",
      )}
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div>{children}</div>
    </div>
  );
}

/** Frosted callout on the blue panel. */
export function AsideCallout({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/25 p-4 text-sm font-medium leading-relaxed backdrop-blur-md",
        strong ? "bg-white/25" : "bg-white/15",
      )}
    >
      {children}
    </div>
  );
}

export const authInputClass =
  "h-14 w-full rounded-2xl border border-line bg-tint/60 px-4 text-base text-ink outline-none transition placeholder:text-muted/70 focus:border-primary-strong focus:bg-surface focus:ring-2 focus:ring-primary-strong/20";

export const authPrimaryButtonClass =
  "inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary-strong text-base font-semibold text-white shadow-md shadow-primary-strong/20 transition hover:bg-primary active:scale-[0.98] disabled:scale-100 disabled:opacity-50";

export const authSecondaryButtonClass =
  "inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-tint text-base font-semibold text-ink ring-1 ring-line transition hover:bg-surface active:scale-[0.98] disabled:scale-100 disabled:opacity-50";

export const authLinkClass = "font-semibold text-primary-strong underline-offset-4 hover:underline";

/** 48 px controls for compact forms. Still meets the 48 px minimum tap target. */
export const authCompactControl = "h-12";
