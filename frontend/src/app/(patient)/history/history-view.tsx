"use client";

import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Eye,
  History,
  Hourglass,
  MessageCircleQuestion,
  PencilLine,
  Send,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import { DoctorReplyCard } from "@/components/patient/doctor-reply";
import { LearnedWords } from "@/components/patient/learned-words";
import { EmptyState } from "@/components/patient/page-states";
import { PatientHistorySkeleton } from "@/components/shared/skeletons";
import { patientValue, SummaryCard } from "@/components/patient/summary-card";
import { SummaryLabels } from "@/components/patient/summary-labels";
import { useDoctorReplies } from "@/hooks/use-doctor-replies";
import { useMySummaries } from "@/hooks/use-summary";
import { formatDateTime, useT, type Translate } from "@/i18n";
import { cn } from "@/lib/utils";
import { fieldEntries, isSent, type DoctorResponse, type Summary } from "@/types";

export function HistoryView() {
  const { summaries, isLoading, error, query } = useMySummaries();
  const { replies } = useDoctorReplies();
  const t = useT();
  // Summaries the patient wrote to answer a doctor's questions, by the summary asked about.
  const answered = new Set((summaries ?? []).map((s) => s.follow_up_of).filter((id): id is string => !!id));

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{t("history.title")}</h1>
        <p className="text-muted">{t("history.subtitle")}</p>
      </header>

      {isLoading ? (
        <PatientHistorySkeleton />
      ) : error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-[2rem] bg-surface p-5 shadow-sm">
          <p className="text-ink">{t("history.loadError")}</p>
          <button
            type="button"
            onClick={() => query.refetch()}
            className="inline-flex min-h-12 items-center rounded-full bg-tint px-5 py-2 text-sm font-medium text-primary-strong"
          >
            {t("common.tryAgain")}
          </button>
        </div>
      ) : !summaries?.length ? (
        <EmptyState
          title={t("history.empty")}
          text={t("history.emptyText")}
          href="/communicate"
          action={t("common.tellUs")}
          icon={<History size={24} aria-hidden />}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {summaries.map((s) => (
            <HistoryItem key={s.id} summary={s} reply={replies?.get(s.id)} answered={answered.has(s.id)} />
          ))}
        </ul>
      )}
      <LearnedWords />
    </main>
  );
}

type Chip = { icon: LucideIcon; text: string; tone: string };

function statusChip(summary: Summary, t: Translate): Chip {
  switch (summary.status) {
    case "draft":
      return { icon: PencilLine, text: t("history.chipDraft"), tone: "text-muted" };
    case "processing":
      return { icon: Hourglass, text: t("history.chipProcessing"), tone: "text-muted" };
    case "failed":
      return { icon: AlertCircle, text: t("history.chipFailed"), tone: "text-warning" };
    case "awaiting_confirmation":
    case "confirmed":
      return { icon: ClipboardCheck, text: t("history.chipCheck"), tone: "text-primary-strong" };
    case "shared":
      return {
        icon: Send,
        text: summary.shared_at
          ? t("common.sentToDoctorOn", { date: formatDateTime(summary.shared_at, t.lang) })
          : t("common.sentToDoctor"),
        tone: "text-success",
      };
    case "reviewed":
      return {
        icon: Eye,
        text: summary.reviewed_at
          ? t("common.readByDoctorOn", { date: formatDateTime(summary.reviewed_at, t.lang) })
          : t("common.readByDoctor"),
        tone: "text-success",
      };
  }
}

function HistoryItem({ summary, reply, answered }: { summary: Summary; reply?: DoctorResponse; answered: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const sent = isSent(summary);
  const shown = sent ? summary.confirmed_content : summary.draft_content;
  const chief = shown?.chief_complaint;
  const title = chief
    ? patientValue(summary, "chief_complaint", chief)
    : { text: shown ? t("history.noMainProblem") : t("history.notSorted"), lang: t.lang };
  const chip = statusChip(summary, t);
  const ChipIcon = chip.icon;

  const content = (
    <>
      <span className="flex flex-1 flex-col gap-2">
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <span className={cn("inline-flex items-center gap-1.5 font-medium", chip.tone)}>
            <ChipIcon size={16} aria-hidden /> {chip.text}
          </span>
          {summary.follow_up_of ? (
            <StatusBadge tone="info" icon={MessageCircleQuestion}>
              {t("followUp.chip")}
            </StatusBadge>
          ) : null}
          {summary.urgent ? (
            <StatusBadge tone="urgent" icon={AlertTriangle}>
              {t("history.urgent")}
            </StatusBadge>
          ) : summary.flagged ? (
            <StatusBadge tone="warning" icon={AlertTriangle}>
              {t("history.highPain")}
            </StatusBadge>
          ) : null}
        </span>
        <span lang={title.lang} dir="auto" className="text-start text-xl font-semibold text-ink">
          {title.text}
        </span>
        <span className="text-sm text-muted">{formatDateTime(summary.created_at, t.lang)}</span>
      </span>
    </>
  );

  const rowClass =
    "flex min-h-12 w-full items-center gap-3 rounded-[2rem] bg-surface p-5 text-start shadow-sm transition active:scale-[0.99]";

  if (!sent) {
    return (
      <li>
        <Link href={`/symptoms?id=${encodeURIComponent(summary.id)}`} className={rowClass}>
          {content}
          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary-strong">
            {summary.status === "awaiting_confirmation" || summary.status === "confirmed"
              ? t("history.check")
              : t("common.continue")}{" "}
            <ChevronRight size={18} aria-hidden className="rtl:-scale-x-100" />
          </span>
        </Link>
      </li>
    );
  }

  const items = fieldEntries(summary.confirmed_content);
  return (
    <li className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={rowClass}
      >
        {content}
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary-strong">
          {open ? t("history.hide") : t("history.show")}
          <ChevronDown size={18} aria-hidden className={cn("transition", open && "rotate-180")} />
        </span>
      </button>
      {reply ? <DoctorReplyCard reply={reply} answered={answered} /> : null}
      <div id={panelId} hidden={!open} className="flex flex-col gap-3 ps-3">
        {open && (
          <>
            <SummaryLabels summary={summary} />
            {items.length ? (
              <ul className="flex flex-col gap-3" aria-label={t("history.confirmedAria")}>
                {items.map(([key, field]) => (
                  <SummaryCard key={key} fieldKey={key} field={field} summary={summary} />
                ))}
              </ul>
            ) : (
              <p className="rounded-[2rem] bg-surface p-5 text-muted">{t("history.noItems")}</p>
            )}
          </>
        )}
      </div>
    </li>
  );
}
