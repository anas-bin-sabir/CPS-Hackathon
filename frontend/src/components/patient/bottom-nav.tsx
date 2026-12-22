"use client";

import { ClipboardList, History, MessageSquareText, Settings, Shapes, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n";
import type { MessageKey } from "@/i18n/en";
import { cn } from "@/lib/utils";

/** Patient destinations, shared by the phone bottom bar and the wide-screen top tabs. */
export const PATIENT_NAV_ITEMS: { href: string; label: MessageKey; icon: LucideIcon }[] = [
  { href: "/communicate", label: "nav.communicate", icon: MessageSquareText },
  { href: "/pictograms", label: "nav.pictograms", icon: Shapes },
  { href: "/symptoms", label: "nav.summary", icon: ClipboardList },
  { href: "/history", label: "nav.history", icon: History },
  { href: "/settings", label: "nav.settings", icon: Settings },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Pill-shaped bottom navigation for patient screens on phones. Wider screens use PatientTopNav. */
export function PatientBottomNav() {
  const pathname = usePathname();
  const t = useT();
  return (
    <nav
      aria-label={t("nav.aria")}
      className="fixed inset-x-0 bottom-0 z-40 flex md:hidden justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <ul className="flex w-full max-w-md items-stretch justify-between gap-1 rounded-full border border-line bg-surface p-1.5 shadow-lg">
        {PATIENT_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className="group flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-ink"
              >
                <span
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-full transition-colors",
                    active ? "bg-primary-strong text-white" : "bg-tint text-ink group-hover:bg-line",
                  )}
                >
                  <Icon size={22} aria-hidden />
                </span>
                <span className={cn("text-center text-[0.7rem] leading-tight rtl:text-xs rtl:leading-normal", active ? "font-bold" : "font-medium")}>
                  {t(label)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
