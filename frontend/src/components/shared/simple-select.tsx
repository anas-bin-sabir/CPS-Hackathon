"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type SelectOption = { value: string; label: string };

/** Single-value select with a visible or screen-reader label and a 44px tap target. */
export function SimpleSelect({
  value,
  onChange,
  options,
  label,
  placeholder = "Choose…",
  disabled,
  className,
  id,
}: {
  value: string | null;
  onChange: (value: string) => void;
  options: SelectOption[];
  label: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => {
        if (typeof v === "string") onChange(v);
      }}
      items={options}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        aria-label={label}
        className={cn("h-11 min-w-36 rounded-full border-line bg-surface px-4 text-ink data-[size=default]:h-11", className)}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="rounded-2xl">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} className="min-h-11 rounded-xl px-3 focus:bg-tint">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
