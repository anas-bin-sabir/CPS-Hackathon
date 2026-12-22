/** Languages offered at onboarding, with their names written in that language. */
export const LANGUAGES = [
  { code: "en", native: "English", english: "English" },
  { code: "ur", native: "اردو", english: "Urdu" },
  { code: "ar", native: "العربية", english: "Arabic" },
  { code: "es", native: "Español", english: "Spanish" },
  { code: "fr", native: "Français", english: "French" },
  { code: "hi", native: "हिन्दी", english: "Hindi" },
  { code: "bn", native: "বাংলা", english: "Bengali" },
  { code: "zh", native: "中文", english: "Chinese" },
  { code: "pa", native: "ਪੰਜਾਬੀ", english: "Punjabi" },
  { code: "pt", native: "Português", english: "Portuguese" },
  { code: "pl", native: "Polski", english: "Polish" },
  { code: "so", native: "Soomaali", english: "Somali" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export const RTL_LANGUAGES = ["ur", "ar", "fa", "he", "ps"];

export function languageName(code: string | undefined | null): string {
  const l = LANGUAGES.find((x) => x.code === code);
  return l ? l.native : (code ?? "English");
}
