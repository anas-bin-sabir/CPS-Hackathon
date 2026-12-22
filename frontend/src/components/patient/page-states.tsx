"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/i18n";
import type { MessageKey } from "@/i18n/en";
import { ApiError } from "@/lib/api";

/** Calm loading line, announced to screen readers. */
export function LoadingState({ text }: { text?: string }) {
  const t = useT();
  return (
    <div role="status" className="flex items-center justify-center gap-2 p-10 text-muted">
      <Loader2 size={20} className="animate-spin motion-reduce:animate-none" aria-hidden />
      {text ?? t("common.loading")}
    </div>
  );
}

/** White card with a message and one clear next step. */
export function EmptyState({
  title,
  text,
  href,
  action,
  icon,
}: {
  title: string;
  text?: string;
  href: string;
  action: string;
  icon?: ReactNode;
}) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-[2rem] bg-surface p-8 text-center shadow-sm">
      {icon && (
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tint text-primary-strong">
          {icon}
        </span>
      )}
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      {text && <p className="text-muted">{text}</p>}
      <Link
        href={href}
        className="mt-2 inline-flex min-h-12 items-center rounded-full bg-primary-strong px-6 py-2 font-medium text-white transition hover:bg-primary"
      >
        {action}
      </Link>
    </section>
  );
}

/** Message key for a failed API call: `t(errorText(err))`. */
export function errorText(err: unknown): MessageKey {
  if (err instanceof ApiError) {
    if (err.status === 429) return "error.tooManyTries";
    if (err.status === 409) return "error.locked";
    if (err.status === 401) return "error.signInAgain";
    if (err.status === 503 || err.status === 502 || err.status === 504) return "error.offline";
  }
  if (err instanceof TypeError) return "error.offline";
  return "error.generic";
}
