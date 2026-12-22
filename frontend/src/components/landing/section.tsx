import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One wrapper for every landing page section so spacing, backgrounds and headers stay uniform.
 * Sections alternate between the soft lavender gradient ("tint") and plain white ("plain").
 * High-contrast mode swaps both for a solid background.
 */
export function Section({
  id,
  tone,
  labelledBy,
  className,
  children,
}: {
  id: string;
  tone: "tint" | "plain";
  labelledBy: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        "relative w-full scroll-mt-20 py-20 sm:py-24 [html[data-contrast=high]_&]:bg-background",
        tone === "tint" ? "bg-[linear-gradient(180deg,#eef3fd_0%,#e7e9fb_55%,#eef3fd_100%)] dark:bg-[linear-gradient(180deg,#16171b_0%,#1b1d22_55%,#16171b_100%)]" : "bg-surface",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function SectionHeader({
  id,
  eyebrow,
  light,
  bold,
  subtitle,
  align = "center",
}: {
  id: string;
  eyebrow: string;
  light: string;
  bold: string;
  subtitle: ReactNode;
  align?: "center" | "start";
}) {
  return (
    <div className={cn("px-6", align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-xl")}>
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary-strong">{eyebrow}</p>
      <h2 id={id} className="mt-3 text-4xl font-light leading-tight tracking-tight text-balance text-ink sm:text-5xl">
        {light} <span className="font-bold">{bold}</span>
      </h2>
      <p className={cn("mt-4 text-lg text-balance text-muted", align === "center" && "mx-auto max-w-xl")}>{subtitle}</p>
    </div>
  );
}

/** White rounded card used by the text sections (problem, audience, trust). */
export function InfoCard({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-[2rem] bg-surface p-6 shadow-sm ring-1 ring-line sm:p-7 [html[data-contrast=high]_&]:shadow-none [html[data-contrast=high]_&]:ring-2 [html[data-contrast=high]_&]:ring-ink",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function IconBadge({ children, tone = "tint" }: { children: ReactNode; tone?: "tint" | "blue" }) {
  return (
    <span
      className={cn(
        "flex h-12 w-12 shrink-0 items-center justify-center rounded-full",
        tone === "blue" ? "bg-primary-strong text-white" : "bg-tint text-primary-strong",
      )}
    >
      {children}
    </span>
  );
}
