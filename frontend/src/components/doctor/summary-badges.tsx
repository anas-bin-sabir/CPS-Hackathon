import { AlertTriangle, Bot, CheckCheck, FlaskConical, Gauge, Inbox, Keyboard, Mic, Shapes } from "lucide-react";
import { formatDateTime, structuredByLabel } from "@/lib/clinical";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";
import type { InputMode, StructuredBy, SummaryStatus } from "@/types";

/** Default "high pain" threshold, matching the generated `flagged` column. */
export const HIGH_PAIN = 7;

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
        <StatusBadge tone="urgent" icon={AlertTriangle}>
          Urgent
        </StatusBadge>
      ) : null}
      {maxPain !== null && (highPain || showLowPain) ? (
        <StatusBadge tone={highPain ? "warning" : "neutral"} icon={Gauge}>
          Pain {maxPain}/10
        </StatusBadge>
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
      <StatusBadge tone="success" icon={CheckCheck} className={className}>
        Reviewed{reviewedAt ? ` ${formatDateTime(reviewedAt)}` : ""}
      </StatusBadge>
    );
  }
  if (status === "shared") {
    return (
      <StatusBadge tone="info" icon={Inbox} className={className}>
        New
      </StatusBadge>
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
  const tone = by === "demo-sample" ? "sample" : by === "gemini-fallback" || by === "groq-fallback" ? "info" : "neutral";
  return (
    <StatusBadge tone={tone} icon={Icon} className={className}>
      {label}
    </StatusBadge>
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
