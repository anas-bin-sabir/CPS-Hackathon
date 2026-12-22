"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  ClipboardCheck,
  Inbox,
  LogOut,
  ScrollText,
  Shapes,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { useProfile } from "@/hooks/use-profile";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type NavLink = { href: string; label: string; icon: LucideIcon };

const SECTIONS: Record<"doctor" | "admin", { label: string; links: NavLink[] }> = {
  doctor: {
    label: "Doctor",
    links: [
      { href: "/dashboard", label: "Queue", icon: Inbox },
      { href: "/patients", label: "Patients", icon: Users },
    ],
  },
  admin: {
    label: "Admin",
    links: [
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/approvals", label: "Approvals", icon: UserCheck },
      { href: "/admin/pictograms", label: "Pictograms", icon: Shapes },
      { href: "/admin/audit", label: "Audit log", icon: ScrollText },
    ],
  },
};

function NavLinks({ links, activeAware }: { links: NavLink[]; activeAware: boolean }) {
  return (
    <ul className="flex gap-1 overflow-x-auto">
      {links.map(({ href, label, icon: Icon }) =>
        activeAware ? (
          <ActiveLink key={href} href={href} label={label} Icon={Icon} />
        ) : (
          <li key={href}>
            <LinkPill href={href} label={label} Icon={Icon} active={false} />
          </li>
        ),
      )}
    </ul>
  );
}

function ActiveLink({ href, label, Icon }: { href: string; label: string; Icon: LucideIcon }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <li>
      <LinkPill href={href} label={label} Icon={Icon} active={active} />
    </li>
  );
}

function LinkPill({ href, label, Icon, active }: { href: string; label: string; Icon: LucideIcon; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium transition",
        active ? "bg-primary-strong text-white" : "text-ink hover:bg-tint",
      )}
    >
      <Icon size={17} aria-hidden />
      {label}
    </Link>
  );
}

/** Sticky top bar for the doctor and admin areas: brand, section nav, signed-in name, sign out. */
export function AppTopBar({ section }: { section: "doctor" | "admin" }) {
  const { label, links } = SECTIONS[section];
  const { profile } = useProfile();
  const router = useRouter();
  const qc = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    try {
      await getSupabase().auth.signOut();
    } finally {
      qc.clear();
      router.replace("/login");
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
        <Link href={links[0].href} className="flex h-11 items-center gap-2 text-lg font-semibold tracking-tight text-ink">
          TACIT
          <span className="inline-flex items-center gap-1 rounded-full bg-tint px-2.5 py-0.5 text-xs font-medium text-primary-strong">
            <ClipboardCheck size={13} aria-hidden />
            {label}
          </span>
        </Link>

        <div className="ml-auto flex items-center gap-2 sm:order-3">
          {profile ? (
            <span className="hidden max-w-40 truncate text-sm text-muted sm:inline" title={profile.display_name}>
              {profile.display_name}
            </span>
          ) : null}
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-tint px-4 text-sm font-medium text-ink transition hover:bg-line disabled:opacity-60"
          >
            <LogOut size={17} aria-hidden />
            Sign out
          </button>
        </div>

        <nav aria-label={`${label} navigation`} className="order-last w-full sm:order-2 sm:w-auto">
          <Suspense fallback={<NavLinks links={links} activeAware={false} />}>
            <NavLinks links={links} activeAware />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
