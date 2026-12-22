"use client";

import { useInputSession } from "@/store/session";
import { useProfile } from "@/hooks/use-profile";
import { en, type Messages } from "@/i18n/en";
import { ur } from "@/i18n/ur";

/**
 * Patient-screen translations. Doctor and admin screens stay in English.
 *
 * Only English and Urdu UI are supported (plan D11). Patients who pick another language get an
 * English interface, while their summary is still translated into their language by the backend.
 */
export type UiLang = "en" | "ur";

const DICTIONARIES: Record<UiLang, Messages> = { en, ur };

export function toUiLang(code: string | null | undefined): UiLang {
  return code === "ur" ? "ur" : "en";
}

/** The patient's interface language: their saved preference, else the in-progress session's. */
export function useUiLang(override?: string | null): UiLang {
  const { profile } = useProfile();
  const sessionLang = useInputSession((s) => s.language);
  return toUiLang(override ?? profile?.preferences?.language ?? sessionLang);
}

type Vars = Record<string, string | number>;

function format(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Date and time for patient screens. Western digits, so dates match the doctor view and the pain scale. */
export function formatDateTime(iso: string | null | undefined, lang: UiLang): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat(lang === "ur" ? "ur-PK" : "en", {
    dateStyle: "medium",
    timeStyle: "short",
    numberingSystem: "latn",
  }).format(new Date(iso));
}

/**
 * `const t = useT(); t("confirm.share")`, with `{name}` placeholders: `t("history.sharedOn", { date })`.
 * Pass `override` to preview a language before it is saved (onboarding).
 */
export function useT(override?: string | null) {
  const lang = useUiLang(override);
  const dict = DICTIONARIES[lang];
  function t(key: keyof Messages, vars?: Vars): string {
    return format(dict[key] ?? en[key] ?? String(key), vars);
  }
  return Object.assign(t, { lang, dir: lang === "ur" ? ("rtl" as const) : ("ltr" as const) });
}

/** The `t` function returned by `useT()`, for helpers that take it as an argument. */
export type Translate = ReturnType<typeof useT>;
