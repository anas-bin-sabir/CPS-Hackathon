"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2, Mic, Shapes, Type, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { AuthShell, authPrimaryButtonClass } from "@/components/auth/auth-shell";
import { OnboardingAside } from "@/components/auth/auth-visuals";
import { RequireRole } from "@/components/shared/require-role";
import { useInvalidateProfile, useProfile } from "@/hooks/use-profile";
import { useT } from "@/i18n";
import type { MessageKey } from "@/i18n/en";
import { api } from "@/lib/api";
import { NEED_OPTIONS, NOTE_MAX, parseNeeds, serializeNeeds } from "@/lib/communication-needs";
import { LANGUAGES, RTL_LANGUAGES } from "@/lib/languages";
import { cn } from "@/lib/utils";
import { useInputSession } from "@/store/session";
import type { Profile } from "@/types";

const schema = z.object({
  display_name: z
    .string()
    .trim()
    // Messages are dictionary keys, translated where they are shown.
    .min(1, "onboarding.nameRequired" satisfies MessageKey)
    .max(40, "onboarding.nameTooLong" satisfies MessageKey),
  preferred_mode: z.enum(["speech", "text", "pictograms"]),
  language: z.string().min(2),
  text_size: z.enum(["normal", "large", "xlarge"]),
  high_contrast: z.boolean(),
  read_aloud: z.boolean(),
  needs: z.array(z.string()),
  needs_note: z.string().max(NOTE_MAX),
});
type FormValues = z.infer<typeof schema>;

const MODES: { value: FormValues["preferred_mode"]; label: MessageKey; note: MessageKey; icon: LucideIcon }[] = [
  { value: "speech", label: "onboarding.modeSpeech", note: "onboarding.modeSpeechNote", icon: Mic },
  { value: "text", label: "onboarding.modeText", note: "onboarding.modeTextNote", icon: Type },
  { value: "pictograms", label: "onboarding.modePictograms", note: "onboarding.modePictogramsNote", icon: Shapes },
];

const SIZES: { value: FormValues["text_size"]; label: MessageKey; sample: string }[] = [
  { value: "normal", label: "onboarding.sizeNormal", sample: "text-base" },
  { value: "large", label: "onboarding.sizeLarge", sample: "text-xl" },
  { value: "xlarge", label: "onboarding.sizeXlarge", sample: "text-2xl" },
];

function guessLanguage(): string {
  if (typeof navigator === "undefined") return "en";
  const code = navigator.language?.slice(0, 2).toLowerCase();
  return LANGUAGES.some((l) => l.code === code) ? code : "en";
}

function applyPreview(textSize: string, highContrast: boolean) {
  const html = document.documentElement;
  html.dataset.textSize = textSize;
  html.dataset.contrast = highContrast ? "high" : "normal";
}

function applyLanguage(code: string) {
  const html = document.documentElement;
  html.lang = code;
  html.dir = RTL_LANGUAGES.includes(code) ? "rtl" : "ltr";
}

export default function OnboardingPage() {
  return (
    <AuthShell wide aside={<OnboardingAside />}>
      <RequireRole roles={["patient"]}>
        <OnboardingForm />
      </RequireRole>
    </AuthShell>
  );
}

function OnboardingForm() {
  const { profile } = useProfile();
  // RequireRole only renders this once the profile is loaded.
  return profile ? <OnboardingFormInner profile={profile} /> : null;
}

/** The same form, reached later from the Settings tab. Saves in place instead of starting the flow. */
export function SettingsForm() {
  const { profile } = useProfile();
  return profile ? <OnboardingFormInner profile={profile} variant="settings" /> : null;
}

function OnboardingFormInner({ profile, variant = "onboarding" }: { profile: Profile; variant?: "onboarding" | "settings" }) {
  const router = useRouter();
  const invalidateProfile = useInvalidateProfile();
  const setStoreLanguage = useInputSession((s) => s.setLanguage);
  const [saveError, setSaveError] = useState<MessageKey | null>(null);
  const saved = useRef(false);
  const prefs = profile.preferences ?? {};
  const settings = variant === "settings";
  const [justSaved, setJustSaved] = useState(false);
  const initialNeeds = parseNeeds(profile.communication_needs);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      display_name: profile.display_name ?? "",
      preferred_mode: prefs.preferred_mode ?? "speech",
      language: prefs.language ?? guessLanguage(),
      text_size: prefs.text_size ?? "normal",
      high_contrast: prefs.high_contrast ?? false,
      read_aloud: prefs.read_aloud ?? false,
      needs: initialNeeds.chips,
      needs_note: initialNeeds.note,
    },
  });

  const textSize = useWatch({ control, name: "text_size" });
  const highContrast = useWatch({ control, name: "high_contrast" });
  const watchedLanguage = useWatch({ control, name: "language" });
  // The screen switches to Urdu as soon as Urdu is picked, before saving.
  const t = useT(watchedLanguage);

  // Live preview of text size and contrast.
  useEffect(() => {
    applyPreview(textSize, highContrast);
  }, [textSize, highContrast]);

  // Live preview of the page language and direction (right to left for Urdu).
  useEffect(() => {
    if (watchedLanguage) applyLanguage(watchedLanguage);
  }, [watchedLanguage]);

  // Undo the previews if the patient leaves without saving.
  useEffect(
    () => () => {
      if (saved.current) return;
      applyPreview(prefs.text_size ?? "normal", !!prefs.high_contrast);
      applyLanguage(prefs.language ?? "en");
    },
    [prefs.text_size, prefs.high_contrast, prefs.language],
  );

  async function onSubmit(values: FormValues) {
    setSaveError(null);
    setJustSaved(false);
    const { display_name, needs, needs_note, ...preferences } = values;
    try {
      await api.updateMe({
        display_name,
        preferences,
        communication_needs: serializeNeeds(needs, needs_note),
      });
      saved.current = true;
      setStoreLanguage(preferences.language);
      applyLanguage(preferences.language);
      await invalidateProfile();
      if (settings) {
        setJustSaved(true);
        return;
      }
      router.push(preferences.preferred_mode === "pictograms" ? "/pictograms" : "/communicate");
    } catch {
      setSaveError("onboarding.saveError");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        {settings ? (
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-ink">{t("settings.title")}</h1>
        ) : (
          <>
            <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-primary-strong rtl:tracking-normal">
              {t("onboarding.step")}
            </p>
            <h1 className="text-4xl font-light leading-tight tracking-tight text-ink md:text-5xl">
              {t("onboarding.titleA")} <span className="font-bold">{t("onboarding.titleB")}</span>
            </h1>
            <p className="mt-3 text-muted">{t("onboarding.changeLater")}</p>
          </>
        )}
      </div>

      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="flex flex-col gap-5">
        <Card>
          <label htmlFor="display_name" className="text-lg font-semibold text-ink">
            {t("onboarding.nameLabel")}
          </label>
          <p id="display_name-note" className="mt-1 text-sm text-muted">
            {t("onboarding.nameNote")}
          </p>
          <input
            id="display_name"
            dir="auto"
            autoComplete="nickname"
            maxLength={40}
            aria-invalid={!!errors.display_name}
            aria-describedby="display_name-note display_name-error"
            {...register("display_name")}
            className="mt-3 min-h-14 w-full rounded-2xl border border-line bg-surface px-4 py-2 text-base text-ink"
          />
          <p id="display_name-error" role="alert" className="mt-2 text-sm font-medium text-warning">
            {errors.display_name?.message ? t(errors.display_name.message as MessageKey) : null}
          </p>
        </Card>

        <Card>
          <fieldset>
            <legend className="text-lg font-semibold text-ink">{t("onboarding.modeLegend")}</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {MODES.map(({ value, label, note, icon: Icon }) => (
                <ChoiceCard key={value} name="preferred_mode" value={value} register={register}>
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tint text-primary-strong">
                    <Icon size={26} aria-hidden />
                  </span>
                  <span className="text-lg font-semibold text-ink">{t(label)}</span>
                  <span className="text-sm text-muted">{t(note)}</span>
                </ChoiceCard>
              ))}
            </div>
          </fieldset>
        </Card>

        <Card>
          <fieldset>
            <legend className="text-lg font-semibold text-ink">{t("onboarding.languageLegend")}</legend>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {LANGUAGES.map((l) => (
                <ChoiceCard key={l.code} name="language" value={l.code} register={register} compact>
                  <span lang={l.code} dir={RTL_LANGUAGES.includes(l.code) ? "rtl" : "ltr"} className="text-lg font-semibold text-ink">
                    {l.native}
                  </span>
                  <span className="text-xs text-muted">{l.english}</span>
                </ChoiceCard>
              ))}
            </div>
          </fieldset>
        </Card>

        <Card>
          <fieldset>
            <legend className="text-lg font-semibold text-ink">{t("onboarding.sizeLegend")}</legend>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {SIZES.map((s) => (
                <ChoiceCard key={s.value} name="text_size" value={s.value} register={register} compact>
                  <span aria-hidden className={cn("font-semibold text-ink", s.sample)}>
                    {t("onboarding.sizeSample")}
                  </span>
                  <span className="text-sm text-ink">{t(s.label)}</span>
                </ChoiceCard>
              ))}
            </div>
          </fieldset>
        </Card>

        <Card>
          <div className="flex flex-col gap-4">
            <Controller
              control={control}
              name="high_contrast"
              render={({ field }) => (
                <Toggle
                  id="high_contrast"
                  label={t("onboarding.contrast")}
                  note={t("onboarding.contrastNote")}
                  stateLabel={field.value ? t("common.on") : t("common.off")}
                  checked={field.value}
                  onChange={field.onChange}
                />
              )}
            />
            <Controller
              control={control}
              name="read_aloud"
              render={({ field }) => (
                <Toggle
                  id="read_aloud"
                  label={t("onboarding.readAloud")}
                  note={t("onboarding.readAloudNote")}
                  stateLabel={field.value ? t("common.on") : t("common.off")}
                  checked={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
        </Card>

        <Card>
          <fieldset>
            <legend className="text-lg font-semibold text-ink">{t("needs.legend")}</legend>
            <Controller
              control={control}
              name="needs"
              render={({ field }) => (
                <div className="mt-3 flex flex-wrap gap-2">
                  {NEED_OPTIONS.map((o) => {
                    const on = field.value.includes(o.value);
                    return (
                      <button
                        key={o.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => field.onChange(on ? field.value.filter((v) => v !== o.value) : [...field.value, o.value])}
                        className={cn(
                          "inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-4 text-base font-medium transition",
                          on ? "border-primary-strong bg-tint text-ink ring-2 ring-primary-strong" : "border-line bg-surface text-ink",
                        )}
                      >
                        {on ? <Check size={16} strokeWidth={3} aria-hidden /> : null}
                        {t(o.label)}
                      </button>
                    );
                  })}
                </div>
              )}
            />
          </fieldset>
          <label htmlFor="needs_note" className="mt-5 block text-base font-semibold text-ink">
            {t("needs.noteLabel")}
          </label>
          <p id="needs_note-note" className="mt-1 text-sm text-muted">
            {t("needs.noteNote")}
          </p>
          <input
            id="needs_note"
            dir="auto"
            maxLength={NOTE_MAX}
            aria-describedby="needs_note-note"
            {...register("needs_note")}
            className="mt-3 min-h-14 w-full rounded-2xl border border-line bg-surface px-4 py-2 text-base text-ink"
          />
        </Card>

        <p aria-live="assertive" className="min-h-6 font-medium text-warning">
          {saveError ? t(saveError) : null}
        </p>
        <p aria-live="polite" className="min-h-6 font-medium text-ink">
          {justSaved ? t("settings.saved") : null}
        </p>

        <button
          type="submit"
          disabled={isSubmitting}
          className={authPrimaryButtonClass}
        >
          {isSubmitting && <Loader2 className="animate-spin" size={20} aria-hidden />}
          {isSubmitting ? t("onboarding.saving") : settings ? t("settings.save") : t("onboarding.save")}
        </button>
      </form>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <section className="rounded-3xl border border-line bg-tint/40 p-5">{children}</section>;
}

/** Radio styled as a card. Selected state: ring plus checkmark, not color alone. */
function ChoiceCard({
  name,
  value,
  register,
  compact,
  children,
}: {
  name: "preferred_mode" | "language" | "text_size";
  value: string;
  register: ReturnType<typeof useForm<FormValues>>["register"];
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "relative flex cursor-pointer flex-col items-center justify-center gap-1 rounded-3xl border-2 border-line bg-surface text-center transition",
        "has-[:checked]:border-primary-strong has-[:checked]:bg-tint has-[:checked]:ring-2 has-[:checked]:ring-primary-strong",
        "has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
        // Top padding keeps the check badge clear of tall Urdu glyphs.
        compact ? "min-h-16 px-3 pb-3 pt-6" : "min-h-36 p-4",
      )}
    >
      <input type="radio" value={value} {...register(name)} className="peer sr-only" />
      <span
        aria-hidden
        className="absolute end-2 top-2 hidden h-7 w-7 items-center justify-center rounded-full bg-primary-strong text-white peer-checked:flex"
      >
        <Check size={16} strokeWidth={3} />
      </span>
      {children}
    </label>
  );
}

function Toggle({
  id,
  label,
  note,
  stateLabel,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  note: string;
  /** Translated "On" / "Off" for screen readers. */
  stateLabel: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <span id={`${id}-label`} className="block text-lg font-semibold text-ink rtl:leading-loose">
          {label}
        </span>
        <span id={`${id}-note`} className="block text-sm text-muted rtl:leading-loose">
          {note}
        </span>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-note`}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-12 w-20 shrink-0 items-center rounded-full border-2 transition",
          checked ? "border-primary-strong bg-primary-strong" : "border-line bg-tint",
        )}
      >
        <span
          className={cn(
            "absolute flex h-9 w-9 items-center justify-center rounded-full bg-white shadow transition-all",
            checked ? "start-[2.4rem] text-primary-strong" : "start-1 text-transparent",
          )}
        >
          <Check size={18} strokeWidth={3} aria-hidden />
        </span>
        <span className="sr-only">{stateLabel}</span>
      </button>
    </div>
  );
}
