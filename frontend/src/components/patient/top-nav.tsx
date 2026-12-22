"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProfileMenu } from "@/components/shared/profile-menu";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { PATIENT_NAV_ITEMS, isActive } from "./bottom-nav";

/**
 * Sticky top bar for patient screens below lg: brand, theme toggle and account menu (Settings,
 * Sign out). Tablets (md+) also get the section tabs here; phones keep them in PatientBottomNav.
 * Laptops (lg+) use the AppShell sidebar and header. Logical spacing (ms-*) mirrors it in Urdu.
 */
export function PatientTopNav() {
  const pathname = usePathname();
  const t = useT();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur lg:hidden">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-2 md:px-6">
        <Link
          href={PATIENT_NAV_ITEMS[0].href}
          lang="en"
          className="flex h-12 items-center text-lg font-semibold tracking-tight text-ink"
        >
          TACIT
        </Link>
        <nav aria-label={t("nav.aria")} className="ms-auto hidden min-w-0 overflow-x-auto md:block">
          <ul className="flex items-center gap-1">
            {/* Settings is in the account menu here, which keeps the bar on one line. */}
            {PATIENT_NAV_ITEMS.filter((i) => i.href !== "/settings").map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-full px-4 text-base transition-colors",
                      active ? "bg-primary-strong font-bold text-white" : "font-medium text-ink hover:bg-tint",
                    )}
                  >
                    <Icon size={20} aria-hidden />
                    {t(label)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="ms-auto flex shrink-0 items-center gap-1 md:ms-0">
          <ThemeToggle translate />
          <ProfileMenu section="patient" showName={false} />
        </div>
      </div>
    </header>
  );
}
