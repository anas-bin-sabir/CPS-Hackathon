"use client";

import type { Session } from "@supabase/supabase-js";
import { FlaskConical } from "lucide-react";
import { usePathname } from "next/navigation";
import { useProfile } from "@/hooks/use-profile";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** Guest patients (anonymous sign-in) and the shared demo doctor (app_metadata.demo, set by the backend). */
export function isDemoSession(session: Session | null | undefined): boolean {
  if (!session) return false;
  return !!session.user.is_anonymous || session.user.app_metadata?.demo === true;
}

// Patient screens where someone types, speaks or picks symptoms. The notice shows here for every
// account, because this is where real medical details could be entered.
const INPUT_ROUTES = ["/communicate", "/pictograms", "/symptoms", "/confirmation"];

/**
 * "Demo only, don't enter real medical information." Shown where it matters instead of on every page:
 * always for demo accounts, and on patient input screens for everyone.
 */
export function DemoNotice({ translate = true, force = false, className }: { translate?: boolean; force?: boolean; className?: string }) {
  const { session } = useProfile();
  const pathname = usePathname();
  const t = useT(translate ? undefined : "en");
  const demo = isDemoSession(session);
  const onInputScreen = INPUT_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  if (!force && !demo && !onInputScreen) return null;

  return (
    <p
      role="note"
      className={cn(
        "flex items-center justify-center gap-2 border-b border-line bg-tint px-4 py-2 text-center text-sm text-ink",
        className,
      )}
    >
      <FlaskConical size={16} aria-hidden className="shrink-0 text-primary-strong" />
      <span>
        {demo ? <span className="font-semibold">{t("demo.account")} · </span> : null}
        {t("demo.notice")}
      </span>
    </p>
  );
}
