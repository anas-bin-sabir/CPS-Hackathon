"use client";

import { Menu } from "@base-ui/react/menu";
import { ChevronDown, Loader2, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useProfile } from "@/hooks/use-profile";
import { useSignOut } from "@/hooks/use-sign-out";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { SHELL_SECTIONS, type ShellSection } from "./nav-config";

const STAFF_ROLE: Record<Exclude<ShellSection, "patient">, string> = {
  doctor: "Doctor",
  admin: "Administrator",
};

function initials(name: string | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  // Array.from keeps a non-Latin first letter (or an emoji) in one piece.
  const first = Array.from(parts[0])[0] ?? "";
  const second = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] ?? "") : "";
  return (first + second).toUpperCase();
}

/**
 * Avatar button that opens the account menu: who is signed in, Settings and Sign out.
 * Guests get a warning before signing out, because an anonymous account can't be signed back into.
 */
export function ProfileMenu({ section, showName = true }: { section: ShellSection; showName?: boolean }) {
  const { session, profile } = useProfile();
  const { signOut, signingOut } = useSignOut();
  // Patient menus follow the patient's language; doctor and admin menus stay English.
  const t = useT(section === "patient" ? undefined : "en");
  const [confirmGuest, setConfirmGuest] = useState(false);

  const isGuest = !!session?.user.is_anonymous;
  const email = isGuest ? null : session?.user.email;
  const role =
    section === "patient" ? (isGuest ? t("shell.roleGuest") : t("shell.rolePatient")) : STAFF_ROLE[section];
  const name = profile?.display_name || role;

  function onSignOut() {
    if (isGuest) setConfirmGuest(true);
    else void signOut();
  }

  const itemClass =
    "flex min-h-12 w-full cursor-default items-center gap-3 rounded-xl px-3 text-start text-sm font-medium text-ink outline-none select-none data-[highlighted]:bg-tint data-[disabled]:opacity-60";

  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          aria-label={t("shell.accountMenu")}
          className="group inline-flex h-12 items-center gap-2 rounded-full p-1 pe-2 text-ink transition hover:bg-tint data-[popup-open]:bg-tint"
        >
          <span
            aria-hidden
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-strong text-sm font-semibold text-white"
          >
            {initials(profile?.display_name)}
          </span>
          {showName ? (
            <span className="hidden max-w-36 truncate text-sm font-medium xl:inline rtl:leading-[2.2]" dir="auto">
              {name}
            </span>
          ) : null}
          <ChevronDown size={16} aria-hidden className="text-muted transition group-data-[popup-open]:rotate-180" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="bottom" align="end" sideOffset={8} className="z-50 outline-none">
            <Menu.Popup className="w-72 max-w-[calc(100vw-2rem)] origin-[var(--transform-origin)] rounded-2xl border border-line bg-surface p-2 text-ink shadow-xl outline-none transition-[opacity,scale] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
              <div className="flex items-center gap-3 px-3 py-3">
                <span
                  aria-hidden
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tint text-sm font-semibold text-primary-strong"
                >
                  {initials(profile?.display_name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold rtl:leading-[2.2]" dir="auto">
                    {name}
                  </p>
                  <p className="truncate text-xs text-muted rtl:leading-[2.2]" dir={email ? "ltr" : undefined}>
                    {email ?? role}
                  </p>
                  {email ? <p className="text-xs text-muted rtl:leading-[2.2]">{role}</p> : null}
                </div>
              </div>
              <Menu.Separator className="my-1 h-px bg-line" />
              <Menu.LinkItem closeOnClick render={<Link href={SHELL_SECTIONS[section].settingsHref} />} className={itemClass}>
                <Settings size={18} aria-hidden className="text-muted" />
                {t("nav.settings")}
              </Menu.LinkItem>
              <Menu.Item onClick={onSignOut} disabled={signingOut} className={cn(itemClass, "text-destructive")}>
                {signingOut ? <Loader2 size={18} aria-hidden className="animate-spin" /> : <LogOut size={18} aria-hidden />}
                {t("shell.signOut")}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      <ConfirmDialog
        open={confirmGuest}
        onOpenChange={setConfirmGuest}
        title={t("shell.guestTitle")}
        description={t("shell.guestBody")}
        confirmLabel={t("shell.signOut")}
        cancelLabel={t("common.cancel")}
        successMessage={null}
        onConfirm={signOut}
      />
    </>
  );
}
