import {
  ClipboardList,
  History,
  LayoutDashboard,
  Inbox,
  MessageSquareText,
  ScrollText,
  Settings,
  Shapes,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { MessageKey } from "@/i18n/en";

export type ShellSection = "patient" | "doctor" | "admin";
export type ShellNavItem = { href: string; label: string; icon: LucideIcon };
export type ShellNavGroup = { label: string; items: ShellNavItem[] };

type SectionConfig = {
  /** Badge next to the brand. Patients see no badge. */
  badge: string | null;
  /** Where the profile menu's Settings item goes. */
  settingsHref: string;
  /** Patient labels are dictionary keys; doctor and admin labels are plain English. */
  translated: boolean;
  groups: ShellNavGroup[];
};

// Patient labels are MessageKeys (checked below), translated by the shell.
const p = (k: MessageKey) => k;

export const SHELL_SECTIONS: Record<ShellSection, SectionConfig> = {
  patient: {
    badge: null,
    settingsHref: "/settings",
    translated: true,
    groups: [
      {
        label: p("shell.groupTell"),
        items: [
          { href: "/communicate", label: p("nav.communicate"), icon: MessageSquareText },
          { href: "/pictograms", label: p("nav.pictograms"), icon: Shapes },
          { href: "/symptoms", label: p("nav.summary"), icon: ClipboardList },
        ],
      },
      { label: p("shell.groupRecords"), items: [{ href: "/history", label: p("nav.history"), icon: History }] },
      { label: p("shell.groupAccount"), items: [{ href: "/settings", label: p("nav.settings"), icon: Settings }] },
    ],
  },
  doctor: {
    badge: "Doctor",
    settingsHref: "/account",
    translated: false,
    groups: [
      {
        label: "Patients",
        items: [
          { href: "/dashboard", label: "Queue", icon: Inbox },
          { href: "/patients", label: "Patients", icon: Users },
        ],
      },
      { label: "Account", items: [{ href: "/account", label: "Settings", icon: Settings }] },
    ],
  },
  admin: {
    badge: "Admin",
    settingsHref: "/admin/account",
    translated: false,
    groups: [
      { label: "Overview", items: [{ href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard }] },
      {
        label: "People",
        items: [
          { href: "/admin/users", label: "Users", icon: Users },
          { href: "/admin/approvals", label: "Approvals", icon: UserCheck },
        ],
      },
      { label: "Content", items: [{ href: "/admin/pictograms", label: "Pictograms", icon: Shapes }] },
      { label: "Oversight", items: [{ href: "/admin/audit", label: "Audit log", icon: ScrollText }] },
      { label: "Account", items: [{ href: "/admin/account", label: "Settings", icon: Settings }] },
    ],
  },
};

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The nav item for the current page, for the header breadcrumb. */
export function activeItem(section: ShellSection, pathname: string): ShellNavItem | undefined {
  return SHELL_SECTIONS[section].groups.flatMap((g) => g.items).find((i) => isActivePath(pathname, i.href));
}
