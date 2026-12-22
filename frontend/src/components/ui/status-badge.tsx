import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const statusBadge = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", {
  variants: {
    tone: {
      urgent: "bg-urgent/10 text-urgent",
      warning: "bg-warning/10 text-warning",
      success: "bg-success/10 text-success",
      info: "bg-info/10 text-primary-strong",
      sample: "bg-sample/10 text-sample",
      neutral: "bg-tint text-muted",
    },
  },
  defaultVariants: { tone: "neutral" },
});

/** One badge for every status in the app. Always an icon plus text, never color alone. */
export function StatusBadge({
  tone,
  icon: Icon,
  className,
  children,
}: VariantProps<typeof statusBadge> & { icon?: LucideIcon; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn(statusBadge({ tone }), className)}>
      {Icon ? <Icon size={13} aria-hidden /> : null}
      {children}
    </span>
  );
}
