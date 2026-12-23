"use client";

import {
  CalendarCheck,
  CheckCircle2,
  Hospital,
  MessageCircleQuestion,
  MessagesSquare,
  Siren,
  Stethoscope,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useDoctorReplies } from "@/hooks/use-doctor-replies";
import { useSpeak } from "@/hooks/use-speak";
import { useT } from "@/i18n";
import type { MessageKey } from "@/i18n/en";
import { cn } from "@/lib/utils";
import { useInputSession } from "@/store/session";
import type { DoctorResponse, NextStep } from "@/types";

const STEP_ICON: Record<NextStep, LucideIcon> = {
  urgent_care: Siren,
  come_today: Hospital,
  book_appointment: CalendarCheck,
  discuss_at_visit: MessagesSquare,
  no_action: CheckCircle2,
};

/**
 * What the doctor sent back: a next step (a fixed phrase in the patient's language, no AI) and
 * any follow-up questions (the doctor's words, translated and checked by the doctor before sending).
 */
export function DoctorReplyCard({ reply, answered }: { reply: DoctorResponse; answered: boolean }) {
  const t = useT();
  const { speak, stop, speaking, hasVoice } = useSpeak();
  const urgent = reply.next_step === "urgent_care";
  const StepIcon = reply.next_step ? STEP_ICON[reply.next_step] : Stethoscope;
  const stepText = reply.next_step ? t(`next.${reply.next_step}` as MessageKey) : null;
  const questions = reply.questions ?? [];
  const autoTranslated = questions.some((q) => q.translation_by === "ai");
  const lang = reply.language || t.lang;
  const canRead = hasVoice(lang);

  function readAloud() {
    if (speaking) return stop();
    const parts = [stepText, ...(questions.length ? [t("reply.asks"), ...questions.map((q) => q.text)] : [])].filter(
      (p): p is string => !!p,
    );
    speak(parts, lang);
  }

  return (
    <section
      aria-label={t("reply.title")}
      className={cn(
        "flex flex-col gap-3 rounded-[2rem] border-2 p-5",
        urgent ? "border-urgent/50 bg-urgent/5" : "border-primary-strong/30 bg-tint",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold text-ink">
          <Stethoscope size={18} aria-hidden className="text-primary-strong" /> {t("reply.title")}
        </h3>
        {canRead ? (
          <button
            type="button"
            onClick={readAloud}
            aria-pressed={speaking}
            aria-label={t("reply.title")}
            className="inline-flex h-12 w-12 items-center justify-center rounded-full text-primary-strong transition hover:bg-surface"
          >
            <Volume2 size={20} aria-hidden />
          </button>
        ) : null}
      </div>

      {stepText ? (
        <p className={cn("flex items-start gap-3 text-lg font-semibold", urgent ? "text-urgent" : "text-ink")}>
          <StepIcon size={24} aria-hidden className="mt-0.5 shrink-0" />
          <span>{stepText}</span>
        </p>
      ) : null}

      {questions.length ? (
        <div className="flex flex-col gap-2">
          <p className="font-medium text-ink">{t("reply.asks")}</p>
          <ul className="flex flex-col gap-2">
            {questions.map((q, i) => (
              <li key={i} lang={lang} dir="auto" className="rounded-2xl bg-surface px-4 py-3 text-lg text-ink">
                {q.text}
              </li>
            ))}
          </ul>
          {autoTranslated ? <p className="text-xs text-muted">{t("reply.autoTranslated")}</p> : null}
          {answered ? (
            <p className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
              <CheckCircle2 size={16} aria-hidden /> {t("reply.answered")}
            </p>
          ) : (
            <Link
              href={`/communicate?answer=${encodeURIComponent(reply.summary_id)}`}
              className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full bg-primary-strong px-6 font-semibold text-white transition hover:bg-primary"
            >
              <MessageCircleQuestion size={18} aria-hidden /> {t("reply.answer")}
            </Link>
          )}
        </div>
      ) : null}
    </section>
  );
}

/**
 * Shown on the input screens while the patient is answering follow-up questions. Reads
 * `?answer=<summary id>` (from the Answer button) into the input session, so the next summary is
 * linked to the one the doctor asked about.
 */
export function FollowUpBanner() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const followUpOf = useInputSession((s) => s.followUpOf);
  const setFollowUpOf = useInputSession((s) => s.setFollowUpOf);
  const { replies } = useDoctorReplies();
  const fromUrl = params.get("answer");

  useEffect(() => {
    if (fromUrl && fromUrl !== followUpOf) setFollowUpOf(fromUrl);
  }, [fromUrl, followUpOf, setFollowUpOf]);

  const id = fromUrl ?? followUpOf;
  const reply = id ? replies?.get(id) : undefined;
  if (!id || !reply?.questions?.length) return null;

  return (
    <section
      aria-label={t("followUp.banner")}
      className="flex flex-col gap-3 rounded-[2rem] border-2 border-primary-strong/30 bg-tint p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <MessageCircleQuestion size={18} aria-hidden className="text-primary-strong" /> {t("followUp.banner")}
        </p>
        <button
          type="button"
          onClick={() => {
            setFollowUpOf(null);
            if (fromUrl) router.replace(window.location.pathname);
          }}
          className="inline-flex min-h-12 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-medium text-muted hover:bg-surface"
        >
          <X size={16} aria-hidden /> {t("followUp.stop")}
        </button>
      </div>
      <ul className="flex flex-col gap-2">
        {reply.questions.map((q, i) => (
          <li key={i} lang={reply.language} dir="auto" className="rounded-2xl bg-surface px-4 py-3 text-lg text-ink">
            {q.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
