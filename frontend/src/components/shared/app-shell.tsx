"use client";

import { ChevronRight, MessageSquareText, PanelLeftClose, PanelLeftOpen, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { useNavPrefetch } from "@/hooks/use-nav-prefetch";
import { useT } from "@/i18n";
import type { MessageKey } from "@/i18n/en";
import { cn } from "@/lib/utils";
import { SHELL_SECTIONS, activeItem, isActivePath, type ShellSection } from "./nav-config";
import { ApiWarmUp } from "./api-warm-up";
import { DemoNotice } from "./demo-notice";
import { ProfileMenu } from "./profile-menu";
import { ThemeToggle } from "./theme-toggle";

// Collapsed state is remembered per browser. Read through useSyncExternalStore so the server
// render (expanded) and the first client render agree, then the saved value applies.
const COLLAPSE_KEY = "tacit.sidebar-collapsed";
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
const readCollapsed = () => localStorage.getItem(COLLAPSE_KEY) === "1";
function writeCollapsed(value: boolean) {
  localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  listeners.forEach((l) => l());
}

/** One line under the sidebar that restates what this role can and can't see. */
const SIDEBAR_NOTE: Record<ShellSection, string> = {
  patient: "shell.privacyNote" satisfies MessageKey,
  doctor: "You only see summaries your patients confirmed and sent. TACIT does not diagnose.",
  admin: "Admins manage accounts and pictograms. Summary content stays hidden from admins.",
};

/**
 * Laptop and desktop (lg+) frame for the signed-in areas: a collapsible sidebar with grouped
 * navigation, and a header with a breadcrumb and the account menu. Below lg the page keeps its
 * phone and tablet navigation, passed in as `compactNav`; those bars must hide themselves at lg
 * (a wrapper would break their `position: sticky`).
 */
export function AppShell({
  section,
  compactNav,
  children,
}: {
  section: ShellSection;
  compactNav: ReactNode;
  children: ReactNode;
}) {
  const config = SHELL_SECTIONS[section];
  const pathname = usePathname();
  const t = useT(section === "patient" ? undefined : "en");
  const label = (s: string) => (config.translated ? t(s as MessageKey) : s);
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const current = activeItem(section, pathname);
  // Warms each destination's data on hover/focus, and the likely next page once when idle.
  const prefetch = useNavPrefetch(section);
  const home = config.groups[0].items[0].href;
  // Patients see the group ("Tell your doctor"); doctors and admins see their area ("Doctor").
  const currentGroup = config.groups.find((g) => current && g.items.includes(current));
  const crumb = config.translated ? label(currentGroup?.label ?? "nav.aria") : config.badge;

  return (
    <div
      style={{ "--sidebar-w": collapsed ? "5.5rem" : "16rem" } as CSSProperties}
      className="flex w-full flex-1"
    >
      <ApiWarmUp />
      <aside
        aria-label={config.translated ? t("nav.aria") : `${config.badge} navigation`}
        className="sticky top-0 hidden h-dvh w-[var(--sidebar-w)] shrink-0 flex-col border-e border-line bg-surface transition-[width] duration-200 lg:flex"
      >
        <div className={cn("flex h-16 shrink-0 items-center gap-2 border-b border-line px-4", collapsed && "justify-center px-2")}>
          {collapsed ? null : (
            <Link href={home} lang="en" className="flex h-12 min-w-0 items-center gap-2 text-lg font-semibold tracking-tight text-ink">
              TACIT
              {config.badge ? (
                <span className="rounded-full bg-tint px-2.5 py-0.5 text-xs font-medium text-primary-strong">{config.badge}</span>
              ) : null}
            </Link>
          )}
          <button
            type="button"
            onClick={() => writeCollapsed(!collapsed)}
            aria-label={collapsed ? t("shell.expand") : t("shell.collapse")}
            aria-expanded={!collapsed}
            title={collapsed ? t("shell.expand") : t("shell.collapse")}
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-tint hover:text-ink",
              !collapsed && "ms-auto",
            )}
          >
            {collapsed ? (
              <PanelLeftOpen size={20} aria-hidden className="rtl:-scale-x-100" />
            ) : (
              <PanelLeftClose size={20} aria-hidden className="rtl:-scale-x-100" />
            )}
          </button>
        </div>

        <nav className="overflow-y-auto px-3 py-4">
          {config.groups.map((group, gi) => (
            <div key={group.label} className={cn(gi > 0 && "mt-4 border-t border-line pt-4")}>
              {collapsed ? null : (
                <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted rtl:tracking-normal">
                  {label(group.label)}
                </p>
              )}
              <ul className="flex flex-col gap-1">
                {group.items.map(({ href, label: itemLabel, icon: Icon }) => {
                  const active = isActivePath(pathname, href);
                  const text = label(itemLabel);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        onPointerEnter={() => prefetch(href)}
                        onFocus={() => prefetch(href)}
                        aria-label={collapsed ? text : undefined}
                        title={collapsed ? text : undefined}
                        className={cn(
                          "flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm transition-colors",
                          collapsed && "justify-center px-0",
                          active ? "bg-primary-strong font-semibold text-white" : "font-medium text-ink hover:bg-tint",
                        )}
                      >
                        <Icon size={20} aria-hidden className="shrink-0" />
                        {collapsed ? null : <span className="truncate rtl:leading-[2.2]">{text}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {collapsed ? null : (
          <p className="m-3 flex gap-2 rounded-2xl bg-tint p-3 text-xs leading-relaxed text-muted">
            <ShieldCheck size={16} aria-hidden className="mt-0.5 shrink-0 text-primary-strong" />
            {section === "patient" ? t(SIDEBAR_NOTE.patient as MessageKey) : SIDEBAR_NOTE[section]}
          </p>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 hidden h-16 shrink-0 items-center gap-4 border-b border-line bg-surface/95 px-6 backdrop-blur lg:flex">
          <nav aria-label="Breadcrumb" className="min-w-0">
            <ol className="flex items-center gap-1.5 text-sm">
              <li className="text-muted">{crumb}</li>
              {current ? (
                <>
                  <li aria-hidden className="text-muted">
                    <ChevronRight size={14} className="rtl:-scale-x-100" />
                  </li>
                  <li aria-current="page" className="truncate font-semibold text-ink rtl:leading-[2.2]">
                    {label(current.label)}
                  </li>
                </>
              ) : null}
            </ol>
          </nav>

          <div className="ms-auto flex items-center gap-3">
            {section === "patient" && !isActivePath(pathname, "/communicate") ? (
              <Link
                href="/communicate"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-primary-strong px-5 text-sm font-semibold text-white transition hover:bg-primary"
              >
                <MessageSquareText size={18} aria-hidden />
                {t("common.tellUs")}
              </Link>
            ) : null}
            <ThemeToggle translate={config.translated} />
            <ProfileMenu section={section} />
          </div>
        </header>

        {/* Phone and tablet navigation. Each bar hides itself at lg, where the sidebar takes over. */}
        {compactNav}
        <DemoNotice translate={config.translated} />
        {children}
      </div>
    </div>
  );
}
