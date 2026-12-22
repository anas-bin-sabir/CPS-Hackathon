import { ArrowRight } from "lucide-react";
import Link from "next/link";

export const NAV = [
  { href: "#problem", label: "Why TACIT" },
  { href: "#how", label: "How it works" },
  { href: "#tools", label: "What's included" },
  { href: "#trust", label: "Privacy" },
  { href: "#faq", label: "FAQ" },
  { href: "#contact", label: "Contact" },
];

const navLink =
  "inline-flex min-h-12 items-center rounded-full px-3 text-sm font-medium text-muted transition hover:text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-line/70 bg-[#eef3fd]/90 backdrop-blur-md [html[data-contrast=high]_&]:border-ink [html[data-contrast=high]_&]:bg-background [html[data-contrast=high]_&]:backdrop-blur-none">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-6 py-2">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center gap-2 rounded-full text-xl font-bold tracking-tight text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          TACIT
          <span className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary-strong">
            Demo
          </span>
        </Link>
        <nav aria-label="Sections" className="ms-6 hidden lg:block">
          <ul className="flex items-center">
            {NAV.map((n) => (
              <li key={n.href}>
                <a href={n.href} className={navLink}>
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <Link
            href="/login"
            className="hidden min-h-12 items-center rounded-full px-5 text-sm font-semibold text-ink ring-1 ring-line transition hover:bg-surface focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary-strong px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Try as guest <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </div>
    </header>
  );
}
