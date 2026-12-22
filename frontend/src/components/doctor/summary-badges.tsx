import { AlertTriangle, Bot, CheckCheck, FlaskConical, Gauge, Inbox, Keyboard, Mic, Shapes } from "lucide-react";
import { formatDateTime, structuredByLabel } from "@/lib/clinical";
import { cn } from "@/lib/utils";
import type { InputMode, StructuredBy, SummaryStatus } from "@/types";

/** Default "high pain" threshold, matching the generated `flagged` column. */
export const HIGH_PAIN = 7;

const pill = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold";

/** Urgent and pain badges. Always icon + text, never color alone. */
export function FlagBadges({
  urgent,
  maxPain,
  showLowPain = true,
  className,
}: {
  urgent: boolean;
  maxPain: number | null;
  showLowPain?: boolean;
  className?: string;
}) {
  const highPain = maxPain !== null && maxPain >= HIGH_PAIN;
  if (!urgent && maxPain === null) return null;
  return (
    <span className={cn("flex flex-wrap gap-1.5", className)}>
      {urgent ? (
        <span className={cn(pill, "bg-destructive/10 text-destructive")}>
          <AlertTriangle size={13} aria-hidden /> Urgent
        </span>
      ) : null}
      {maxPain !== null && (highPain || showLowPain) ? (
        <span className={cn(pill, highPain ? "bg-warning/10 text-warning" : "bg-tint text-muted")}>
          <Gauge size={13} aria-hidden /> Pain {maxPain}/10
        </span>
      ) : null}
    </span>
  );
}

/** Doctor-side review state. Always icon + text. */
export function ReviewStatusBadge({
  status,
  reviewedAt,
  className,
}: {
  status: SummaryStatus;
  reviewedAt?: string | null;
  className?: string;
}) {
  if (status === "reviewed") {
    return (
      <span className={cn(pill, "bg-success/10 text-success", className)}>
        <CheckCheck size={13} aria-hidden /> Reviewed{reviewedAt ? ` ${formatDateTime(reviewedAt)}` : ""}
      </span>
    );
  }
  if (status === "shared") {
    return (
      <span className={cn(pill, "bg-primary/10 text-primary-strong", className)}>
        <Inbox size={13} aria-hidden /> New
      </span>
    );
  }
  return null;
}

/** Shows how the summary was structured. Hidden only for the normal MedGemma path when `quiet`. */
export function ProvenanceBadge({
  by,
  quiet = false,
  className,
}: {
  by: StructuredBy | null;
  quiet?: boolean;
  className?: string;
}) {
  const label = structuredByLabel(by);
  if (!label) return null;
  const isMedGemma = by === "medgemma-space" || by === "medgemma-ollama";
  if (quiet && isMedGemma) return null;
  const Icon = by === "demo-sample" ? FlaskConical : by === "pictograms-only" ? Shapes : Bot;
  return (
    <span
      className={cn(
        pill,
        by === "demo-sample" ? "bg-warning/10 text-warning" : by === "gemini-fallback" ? "bg-tint text-primary-strong" : "bg-tint text-muted",
        className,
      )}
    >
      <Icon size={13} aria-hidden /> {label}
    </span>
  );
}

const MODE_META: Record<InputMode, { icon: typeof Mic; label: string }> = {
  speech: { icon: Mic, label: "Speech" },
  text: { icon: Keyboard, label: "Text" },
  pictogram: { icon: Shapes, label: "Pictograms" },
};

/** Icons for the input modes used, with an accessible list of their names. */
export function InputModeIcons({ modes, className }: { modes: InputMode[]; className?: string }) {
  const known = modes.filter((m): m is InputMode => m in MODE_META);
  if (!known.length) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 text-muted", className)} aria-label={`Input: ${known.map((m) => MODE_META[m].label).join(", ")}`} role="img">
      {known.map((m) => {
        const { icon: Icon, label } = MODE_META[m];
        return (
          <span key={m} title={label} className="flex h-7 w-7 items-center justify-center rounded-full bg-tint text-primary-strong">
            <Icon size={14} aria-hidden />
          </span>
        );
      })}
    </span>
  );
}
