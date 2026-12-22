import { AlertTriangle, Inbox, Loader2, RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function LoadingState({ label = "Loading…", className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn("flex items-center justify-center gap-2 rounded-[2rem] bg-surface p-8 text-muted shadow-sm", className)}>
      <Loader2 size={18} className="animate-spin" aria-hidden />
      {label}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  icon,
  className,
}: {
  title: string;
  children?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-2 rounded-[2rem] bg-surface p-8 text-center shadow-sm", className)}>
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-tint text-primary-strong">
        {icon ?? <Inbox size={22} aria-hidden />}
      </span>
      <p className="font-semibold text-ink">{title}</p>
      {children ? <div className="max-w-md text-sm text-muted">{children}</div> : null}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  const message = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : "Something went wrong.";
  return (
    <div role="alert" className={cn("flex flex-col items-center gap-3 rounded-[2rem] bg-surface p-8 text-center shadow-sm", className)}>
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle size={22} aria-hidden />
      </span>
      <p className="font-semibold text-ink">Couldn&apos;t load this</p>
      <p className="max-w-md text-sm text-muted">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-tint px-5 text-sm font-medium text-ink transition hover:bg-line"
        >
          <RotateCw size={16} aria-hidden /> Try again
        </button>
      ) : null}
    </div>
  );
}

/** Inline error text for a failed write. */
export function InlineError({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <p role="alert" className="text-sm font-medium text-destructive">
      {message}
    </p>
  );
}
