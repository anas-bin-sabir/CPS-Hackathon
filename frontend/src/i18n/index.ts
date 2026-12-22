"use client";

import { useInputSession } from "@/store/session";
import { useProfile } from "@/hooks/use-profile";
import { ar } from "@/i18n/ar";
import { bn } from "@/i18n/bn";
import { en, type Messages } from "@/i18n/en";
import { es } from "@/i18n/es";
import { fr } from "@/i18n/fr";
import { hi } from "@/i18n/hi";
import { pa } from "@/i18n/pa";
import { pl } from "@/i18n/pl";
import { pt } from "@/i18n/pt";
import { so } from "@/i18n/so";
import { ur } from "@/i18n/ur";
import { zh } from "@/i18n/zh";
import { RTL_LANGUAGES, type LanguageCode } from "@/lib/languages";

/**
 * Patient-screen translations, one dictionary per language offered at onboarding. Doctor and admin
 * screens stay in English. A language without a dictionary falls back to English, and any key
 * missing from a dictionary falls back to the English string.
 */
export type UiLang = LanguageCode;

const DICTIONARIES: Record<UiLang, Messages> = { en, ur, ar, es, fr, hi, bn, zh, pa, pt, pl, so };

/** Locale used for dates in each language. Urdu and Punjabi name their region for the right script. */
const DATE_LOCALES: Record<UiLang, string> = {
  en: "en",
  ur: "ur-PK",
  ar: "ar",
  es: "es",
  fr: "fr",
  hi: "hi-IN",
  bn: "bn",
  zh: "zh-CN",
  pa: "pa-Guru-IN",
  pt: "pt",
  pl: "pl",
  so: "so",
};

export function toUiLang(code: string | null | undefined): UiLang {
  const base = (code ?? "").split("-")[0].toLowerCase();
  return base in DICTIONARIES ? (base as UiLang) : "en";
}

export function isRtl(lang: string): boolean {
  return RTL_LANGUAGES.includes(lang);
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
  return new Intl.DateTimeFormat(DATE_LOCALES[lang] ?? "en", {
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
  return Object.assign(t, { lang, dir: isRtl(lang) ? ("rtl" as const) : ("ltr" as const) });
}

/** The `t` function returned by `useT()`, for helpers that take it as an argument. */
export type Translate = ReturnType<typeof useT>;
