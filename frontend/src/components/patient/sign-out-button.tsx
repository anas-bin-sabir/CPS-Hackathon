"use client";

import { Loader2, LogOut } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useProfile } from "@/hooks/use-profile";
import { useSignOut } from "@/hooks/use-sign-out";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * Sign out for patients on phones, where there is no header with the account menu. Guests are
 * warned first, because an anonymous account can't be signed back into.
 */
export function PatientSignOutButton({ className }: { className?: string }) {
  const { session } = useProfile();
  const { signOut, signingOut } = useSignOut();
  const t = useT();
  const [confirmGuest, setConfirmGuest] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => (session?.user.is_anonymous ? setConfirmGuest(true) : void signOut())}
        disabled={signingOut}
        className={cn(
          "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-line bg-surface px-6 text-base font-semibold text-destructive transition hover:bg-tint disabled:opacity-60",
          className,
        )}
      >
        {signingOut ? <Loader2 size={18} aria-hidden className="animate-spin" /> : <LogOut size={18} aria-hidden />}
        {t("shell.signOut")}
      </button>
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
