"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * Switches between light and dark. Patient screens pass `translate` so the label follows the
 * patient's language; everywhere else stays English.
 */
export function ThemeToggle({ translate = false, className }: { translate?: boolean; className?: string }) {
  const { theme, toggle } = useTheme();
  const t = useT(translate ? undefined : "en");
  const dark = theme === "dark";
  const label = dark ? t("shell.themeLight") : t("shell.themeDark");

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-ink transition hover:bg-tint",
        className,
      )}
    >
      {dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}
    </button>
  );
}
