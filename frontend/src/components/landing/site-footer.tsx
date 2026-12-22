import { ArrowUpRight, ShieldCheck } from "lucide-react";
import Link from "next/link";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "#how", label: "How it works" },
      { href: "#tools", label: "What's included" },
      { href: "#faq", label: "FAQ" },
      { href: "/login", label: "Try as a guest" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Sign in" },
      { href: "/register", label: "Create an account" },
      { href: "#contact", label: "Contact us" },
      { href: "#trust", label: "Privacy and safety" },
    ],
  },
  {
    title: "Credits",
    links: [
      { href: "https://arasaac.org", label: "ARASAAC pictograms", external: true },
      { href: "https://huggingface.co/google/medgemma-2-E4B-it", label: "MedGemma 2", external: true },
    ],
  },
];

const linkClass =
  "inline-flex min-h-12 items-center gap-1 rounded-lg text-white/80 underline-offset-4 transition hover:text-white hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white [html[data-contrast=high]_&]:text-white";

export function SiteFooter() {
  return (
    <footer className="w-full bg-ink text-white">
      <div className="mx-auto max-w-6xl px-6 pb-8 pt-14">
        <div className="grid gap-10 md:grid-cols-[1.3fr_repeat(3,1fr)]">
          <div>
            <p className="text-2xl font-bold tracking-tight">TACIT</p>
            <p className="mt-3 max-w-xs text-white/80 [html[data-contrast=high]_&]:text-white">
              The patient says it their way. The doctor reads it their way. The patient confirms they match.
            </p>
            <p className="mt-5 inline-flex items-start gap-2 rounded-2xl border border-white/20 px-4 py-3 text-sm text-white/90 [html[data-contrast=high]_&]:border-white [html[data-contrast=high]_&]:text-white">
              <ShieldCheck size={18} className="mt-0.5 shrink-0" aria-hidden />
              Demo only, not for clinical use. TACIT gives no diagnosis or medical advice.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-white/60 [html[data-contrast=high]_&]:text-white">
                {col.title}
              </p>
              <ul className="mt-2">
                {col.links.map((l) =>
                  "external" in l && l.external ? (
                    <li key={l.label}>
                      <a href={l.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                        {l.label} <ArrowUpRight size={14} aria-hidden />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    </li>
                  ) : (
                    <li key={l.label}>
                      <Link href={l.href} className={linkClass}>
                        {l.label}
                      </Link>
                    </li>
                  ),
                )}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/15 pt-6 text-sm text-white/60 sm:flex-row sm:items-center sm:justify-between [html[data-contrast=high]_&]:border-white [html[data-contrast=high]_&]:text-white">
          <p>© 2026 TACIT. Built for a hackathon.</p>
          <p>Pictograms: Sergio Palao, ARASAAC, CC BY-NC-SA.</p>
        </div>
      </div>
    </footer>
  );
}
