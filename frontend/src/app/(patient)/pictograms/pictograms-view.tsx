"use client";

import { Angry, ArrowRight, Check, Frown, Laugh, Loader2, Meh, Smile, type LucideIcon } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { ArasaacCredit } from "@/components/patient/arasaac-credit";
import { ArasaacImage } from "@/components/patient/arasaac-image";
import { BODY_REGIONS, BodyMap, type BodyRegionSlug } from "@/components/patient/body-map";
import { FollowUpBanner } from "@/components/patient/doctor-reply";
import { SubmitProgress } from "@/components/patient/submit-progress";
import { DEFAULT_PICTOGRAMS, pictogramLabel, usePictograms } from "@/hooks/use-pictograms";
import { useProfile } from "@/hooks/use-profile";
import { useSubmitSummary } from "@/hooks/use-submit-summary";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { useInputSession } from "@/store/session";
import type { Pictogram } from "@/types";

function painFace(n: number): LucideIcon {
  if (n === 0) return Laugh;
  if (n <= 3) return Smile;
  if (n <= 6) return Meh;
  if (n <= 8) return Frown;
  return Angry;
}

/**
 * Calm blue at 0, warm orange at 10. Paired with a face and number, so color is never the only cue.
 * The same in light and dark mode: the tiles are always pastel, so the face and number are always
 * dark navy (not the theme's text color, which turns light in dark mode).
 */
function painColor(n: number) {
  const hue = 215 - (190 * n) / 10;
  return { backgroundColor: `hsl(${hue} 85% 92%)`, borderColor: `hsl(${hue} 70% 45%)`, color: "#0b1330" };
}

function painNumber(p: Pictogram): number {
  const n = Number(p.value ?? p.id.match(/(\d+)$/)?.[1]);
  return Number.isFinite(n) ? n : 0;
}

function SelectedBadge() {
  return (
    <span aria-hidden className="absolute end-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-night text-white">
      <Check size={16} strokeWidth={3} />
    </span>
  );
}

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
      <h2 id={id} className="text-xl font-semibold text-ink">
        {title}
      </h2>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function PictogramsPage() {
  const { profile } = useProfile();
  const t = useT();
  const lang = profile?.preferences?.language || "en";
  const { groups, isLoading, usingDefaults } = usePictograms();
  const pictograms = useInputSession((s) => s.pictograms);
  const originalText = useInputSession((s) => s.originalText);
  const translatedText = useInputSession((s) => s.translatedText);
  const togglePictogram = useInputSession((s) => s.togglePictogram);
  const { submit, step, busy, error } = useSubmitSummary();

  const isSelected = (id: string) => pictograms.some((p) => p.id === id);
  const toggle = (p: Pictogram) => togglePictogram({ id: p.id, category: p.category });

  const body = groups?.body ?? [];
  const regionSlugs = BODY_REGIONS.map((r) => r.slug as string);
  const regionPictogram = (slug: BodyRegionSlug): Pictogram =>
    body.find((p) => p.id === `pictogram:${slug}`) ??
    DEFAULT_PICTOGRAMS.find((p) => p.id === `pictogram:${slug}`)!;
  const otherBody = body.filter((p) => !regionSlugs.includes(p.id.replace(/^pictogram:/, "")));

  const allById = new Map<string, Pictogram>();
  for (const p of [...DEFAULT_PICTOGRAMS, ...(groups ? Object.values(groups).flat() : [])]) allById.set(p.id, p);
  const chosenLabels = pictograms.map((tap) => (allById.get(tap.id) ? pictogramLabel(allById.get(tap.id)!, lang) : tap.id));

  const hasText = originalText.trim().length > 0;
  const canContinue = pictograms.length > 0 || hasText;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-5 py-8 pb-52">
      <h1 className="text-4xl font-light leading-tight tracking-tight text-ink">
        {t("pictograms.titleA")}
        <br />
        <span className="font-bold">{t("pictograms.titleB")}</span>
      </h1>

      {/* useSearchParams needs a Suspense boundary so the page shell can still prerender. */}
      <Suspense fallback={null}>
        <FollowUpBanner />
      </Suspense>

      {isLoading || !groups ? (
        <p role="status" className="flex items-center gap-2 text-muted">
          <Loader2 size={18} className="animate-spin" aria-hidden /> {t("pictograms.loading")}
        </p>
      ) : (
        <>
          <Section id="body-heading" title={t("pictograms.whereHurts")} note={t("pictograms.whereNote")}>
            <BodyMap
              isSelected={(slug) => isSelected(regionPictogram(slug).id)}
              onToggle={(slug) => toggle(regionPictogram(slug))}
              labelFor={(slug) => pictogramLabel(regionPictogram(slug), lang)}
            />
            {otherBody.length > 0 && (
              <div className="mt-5">
                <h3 className="text-base font-semibold text-ink">{t("pictograms.otherPlaces")}</h3>
                <TileGrid items={otherBody} lang={lang} isSelected={isSelected} onToggle={toggle} />
              </div>
            )}
          </Section>

          <Section id="pain-heading" title={t("pictograms.howBad")} note={t("pictograms.painNote")}>
            <div className="grid grid-cols-6 gap-2">
              {groups.pain.map((p) => {
                const n = painNumber(p);
                const Face = painFace(n);
                const selected = isSelected(p.id);
                const label = pictogramLabel(p, lang);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    aria-label={
                      n === 0
                        ? t("pictograms.painNone", { label })
                        : n === 10
                          ? t("pictograms.painWorst", { label })
                          : label
                    }
                    onClick={() => toggle(p)}
                    style={painColor(n)}
                    className={cn(
                      "relative flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 transition-transform active:scale-95",
                      selected && "ring-4 ring-ink ring-offset-2",
                    )}
                  >
                    {selected && <SelectedBadge />}
                    <Face size={26} aria-hidden />
                    <span className="text-xl font-bold tabular-nums">{n}</span>
                  </button>
                );
              })}
            </div>
          </Section>

          <Section id="symptom-heading" title={t("pictograms.whatElse")} note={t("pictograms.tapAll")}>
            <TileGrid items={groups.symptom} lang={lang} isSelected={isSelected} onToggle={toggle} />
          </Section>

          <Section id="duration-heading" title={t("pictograms.howLong")}>
            <div className="flex flex-wrap gap-3">
              {groups.duration.map((p) => {
                const selected = isSelected(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggle(p)}
                    className={cn(
                      "inline-flex min-h-14 items-center gap-2 rounded-full border-2 px-5 py-1 text-base font-medium transition active:scale-[0.97]",
                      selected
                        ? "border-ink bg-primary-strong text-white ring-2 ring-ink ring-offset-2"
                        : "border-line bg-tint text-ink hover:bg-line",
                    )}
                  >
                    {selected && <Check size={18} strokeWidth={3} aria-hidden />}
                    {p.arasaac_id !== null && <ArasaacImage id={p.arasaac_id} alt="" size={32} />}
                    {pictogramLabel(p, lang)}
                  </button>
                );
              })}
            </div>
          </Section>

          {usingDefaults && <p className="text-xs text-muted">{t("pictograms.builtIn")}</p>}
          <ArasaacCredit label={t("pictograms.credit")} />
        </>
      )}

      <div className="fixed inset-x-0 bottom-28 z-30 flex justify-center px-4 md:bottom-6 lg:start-[var(--sidebar-w)]">
        <div className="flex w-full max-w-md flex-col gap-2 rounded-[2rem] border border-line bg-surface/95 p-3 shadow-lg backdrop-blur">
          <p aria-live="polite" className="max-h-16 overflow-y-auto px-2 text-sm text-ink">
            {chosenLabels.length > 0 ? (
              <>
                <span className="font-semibold">{t("pictograms.youChose")}</span>{" "}
                {chosenLabels.join(t("common.listSeparator"))}
              </>
            ) : hasText ? (
              t("pictograms.wordsToo")
            ) : (
              t("pictograms.nothingChosen")
            )}
          </p>
          <SubmitProgress step={step} error={error} translate={hasText && lang !== "en" && !translatedText} />
          <button
            type="button"
            onClick={() => submit()}
            disabled={!canContinue || busy}
            className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary-strong py-2 text-lg font-medium text-white shadow-lg shadow-primary-strong/25 transition hover:bg-primary active:scale-[0.98] disabled:opacity-50"
          >
            {busy ? <Loader2 size={20} className="animate-spin" aria-hidden /> : null}
            {t("common.continue")}
            {!busy && <ArrowRight size={20} aria-hidden className="rtl:-scale-x-100" />}
          </button>
        </div>
      </div>
    </main>
  );
}

function TileGrid({
  items,
  lang,
  isSelected,
  onToggle,
}: {
  items: Pictogram[];
  lang: string;
  isSelected: (id: string) => boolean;
  onToggle: (p: Pictogram) => void;
}) {
  return (
    <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((p) => {
        const selected = isSelected(p.id);
        const label = pictogramLabel(p, lang);
        return (
          <li key={p.id}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onToggle(p)}
              className={cn(
                "relative flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 bg-surface p-3 text-center transition active:scale-[0.97]",
                selected ? "border-ink bg-tint ring-4 ring-primary-strong" : "border-line hover:bg-tint",
              )}
            >
              {selected && <SelectedBadge />}
              <ArasaacImage id={p.arasaac_id} alt="" size={80} />
              <span className="text-base font-semibold text-ink">{label}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
