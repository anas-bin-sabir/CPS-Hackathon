"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Loader2,
  ArrowRight,
  FileText,
  Inbox,
  Mail,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Timer,
  UserCheck,
  UserMinus,
  UserX,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BarList,
  CHART,
  ChartCard,
  ColumnChart,
  DonutChart,
  KpiCard,
  Legend,
  TrendChart,
  formatDay,
  formatNumber,
  type Series,
} from "@/components/admin/dashboard-charts";
import { ErrorState } from "@/components/shared/query-states";
import { AdminDashboardSkeleton } from "@/components/shared/skeletons";
import { adminQueries, useLiveAdminStats } from "@/hooks/use-admin-data";
import { LANGUAGES } from "@/lib/languages";
import { cn } from "@/lib/utils";
import type { AdminStats, SummaryStatus } from "@/types";

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
] as const;

const STATUS_STEPS: { status: SummaryStatus; label: string }[] = [
  { status: "draft", label: "Started" },
  { status: "processing", label: "Being structured" },
  { status: "failed", label: "Couldn't structure" },
  { status: "awaiting_confirmation", label: "Waiting for patient check" },
  { status: "confirmed", label: "Confirmed, not sent" },
  { status: "shared", label: "Sent, waiting for doctor" },
  { status: "reviewed", label: "Reviewed by doctor" },
];

const ENGINES: { key: keyof AdminStats["structured_by"]; label: string; color: string }[] = [
  { key: "medgemma-space", label: "MedGemma (Space)", color: CHART[1] },
  { key: "medgemma-ollama", label: "MedGemma (Ollama)", color: CHART[3] },
  { key: "gemini-fallback", label: "Gemini fallback", color: CHART[2] },
  { key: "groq-fallback", label: "GPT-OSS fallback", color: CHART.muted },
  { key: "pictograms-only", label: "Pictograms only", color: CHART[4] },
  { key: "demo-sample", label: "Sample response", color: CHART[5] },
  { key: "not_structured", label: "Not structured yet", color: CHART.grid },
];

const ACTIVITY: Series[] = [
  { key: "created", label: "Started", color: CHART[1] },
  { key: "shared", label: "Sent to doctor", color: CHART[2] },
  { key: "reviewed", label: "Reviewed", color: CHART[4], dashed: true },
];

const SIGNUPS: Series[] = [
  { key: "registered", label: "With email or Google", color: CHART[1] },
  { key: "guests", label: "Guests", color: CHART[2] },
];

function formatMinutes(m: number | null): string {
  if (m === null) return "—";
  if (m < 60) return `${Math.round(m)} min`;
  if (m < 60 * 24) return `${(m / 60).toFixed(1)} h`;
  return `${(m / 60 / 24).toFixed(1)} d`;
}

const languageLabel = (code: string) => {
  const l = LANGUAGES.find((x) => x.code === code);
  return l ? `${l.english}` : code.toUpperCase();
};

const formatClock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** True once `active` has stayed true for `ms` milliseconds. */
function useSlowFlag(active: boolean, ms: number) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setSlow(true), ms);
    return () => {
      clearTimeout(t);
      setSlow(false);
    };
  }, [active, ms]);
  return slow;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
/** Running total, so a sparkline reads as growth over the period rather than daily spikes. */
const cumulative = (xs: number[]) => xs.map((_, i) => sum(xs.slice(0, i + 1)));

export default function AdminDashboard() {
  const [days, setDays] = useState<number>(30);
  // Keeps the previous range on screen while another loads (placeholderData in adminQueries.stats).
  // Live: summary changes trigger a refetch at once; the 30 s poll also catches new accounts.
  const live = useLiveAdminStats();
  const query = useQuery({ ...adminQueries.stats(days), refetchInterval: 30_000 });
  const stats = query.data;
  // A slow first load is usually the free API host waking up (up to about a minute).
  const slow = useSlowFlag(query.isLoading, 5000);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-4xl font-light leading-tight tracking-tight text-ink">
            Admin <span className="font-bold">dashboard</span>
          </h1>
          <p className="mt-2 max-w-2xl text-muted">
            How TACIT is being used. Counts only: admins never see what patients wrote.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Time range" className="inline-flex rounded-full bg-surface p-1 shadow-sm ring-1 ring-line/60">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                aria-pressed={days === r.days}
                onClick={() => setDays(r.days)}
                className={cn(
                  "min-h-12 rounded-full px-4 text-sm font-semibold transition",
                  days === r.days ? "bg-primary-strong text-white shadow-sm" : "text-muted hover:text-ink",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            aria-label="Refresh numbers"
            title="Refresh numbers"
            className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink shadow-sm ring-1 ring-line/60 transition hover:bg-tint disabled:opacity-60"
          >
            <RefreshCw size={18} aria-hidden className={cn(query.isFetching && "animate-spin")} />
          </button>
        </div>
      </div>

      {query.isLoading ? (
        <>
          {slow ? (
            <p role="status" className="flex items-center gap-2 rounded-2xl bg-tint px-4 py-3 text-sm text-ink">
              <Loader2 size={16} aria-hidden className="animate-spin text-primary-strong" />
              The server is waking up. This can take up to a minute the first time.
            </p>
          ) : null}
          <AdminDashboardSkeleton />
        </>
      ) : !stats ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          {query.isError ? (
            // A background refresh failed: keep the last numbers on screen instead of an error page.
            <p role="status" className="flex flex-wrap items-center gap-2 rounded-2xl bg-warning/10 px-4 py-3 text-sm text-ink">
              <AlertTriangle size={16} aria-hidden className="text-warning" />
              Couldn&apos;t refresh just now. Showing numbers from {formatClock(stats.generated_at)}. Trying again
              automatically.
            </p>
          ) : null}
          <DashboardBody stats={stats} live={live} />
        </>
      )}
    </div>
  );
}

function DashboardBody({ stats, live }: { stats: AdminStats; live: boolean }) {
  const { users, summaries } = stats;
  const period = `last ${stats.days} days`;
  const createdSeries = cumulative(stats.summaries_by_day.map((d) => d.created));
  const signupSeries = cumulative(stats.signups_by_day.map((d) => d.registered + d.guests));
  const sharedInPeriod = sum(stats.summaries_by_day.map((d) => d.shared));
  const reviewedInPeriod = sum(stats.summaries_by_day.map((d) => d.reviewed));

  const engineTotal = sum(ENGINES.map((e) => stats.structured_by[e.key] ?? 0));
  const fallbacks =
    (stats.structured_by["gemini-fallback"] ?? 0) +
    (stats.structured_by["groq-fallback"] ?? 0) +
    (stats.structured_by["demo-sample"] ?? 0);
  const structuredCount = engineTotal - (stats.structured_by.not_structured ?? 0);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="People"
          value={formatNumber(users.total)}
          note={`+${formatNumber(users.new_in_period)} in the ${period}`}
          icon={Users}
          spark={signupSeries}
        />
        <KpiCard
          label="Summaries started"
          value={formatNumber(summaries.in_period)}
          note={`${formatNumber(summaries.total)} all time`}
          icon={FileText}
          spark={createdSeries}
        />
        <KpiCard
          label="Waiting for a doctor"
          value={formatNumber(summaries.waiting_review)}
          note={summaries.flagged_waiting ? `${formatNumber(summaries.flagged_waiting)} urgent or pain 7+` : "None flagged"}
          icon={Inbox}
          tone={summaries.flagged_waiting ? "warning" : "primary"}
        />
        <KpiCard
          label="Typical review time"
          value={formatMinutes(summaries.median_review_minutes)}
          note="Median, from sent to reviewed"
          icon={Timer}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          title="Summary activity"
          subtitle={`${formatNumber(summaries.in_period)} started, ${formatNumber(sharedInPeriod)} sent, ${formatNumber(reviewedInPeriod)} reviewed in the ${period}`}
          className="xl:col-span-2"
        >
          <TrendChart
            data={stats.summaries_by_day}
            series={ACTIVITY}
            ariaLabel={`Summaries per day over the ${period}: ${summaries.in_period} started, ${sharedInPeriod} sent to a doctor, ${reviewedInPeriod} reviewed.`}
          />
          <div className="mt-3">
            <Legend series={ACTIVITY} />
          </div>
        </ChartCard>

        <ChartCard title="People by role" subtitle="Everyone with an account" action={{ href: "/admin/users", label: "View all" }}>
          <DonutChart
            centerLabel="people"
            ariaLabel={`${users.patients} patients, ${users.doctors} doctors, ${users.admins} admins.`}
            slices={[
              { label: "Patients with an account", value: users.patients - users.guests, color: CHART[1] },
              { label: "Guest patients", value: users.guests, color: CHART[2] },
              { label: "Doctors", value: users.doctors, color: CHART[4] },
              { label: "Admins", value: users.admins, color: CHART[3] },
            ]}
          />
        </ChartCard>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ChartCard title="How patients communicate" subtitle={`Summaries in the ${period} that used each way`}>
          <BarList
            empty="No summaries in this period"
            items={[
              { label: "Speaking", value: stats.input_modes.speech, color: CHART[1] },
              { label: "Typing", value: stats.input_modes.text, color: CHART[2] },
              { label: "Pictograms", value: stats.input_modes.pictogram, color: CHART[4] },
            ]}
          />
        </ChartCard>

        <ChartCard title="Patient languages" subtitle={`Language of summaries in the ${period}`}>
          <BarList
            empty="No summaries in this period"
            items={stats.languages.slice(0, 6).map((l) => ({
              label: languageLabel(l.language),
              value: l.count,
              hint: summaries.in_period ? `${Math.round((l.count / summaries.in_period) * 100)}%` : undefined,
            }))}
          />
        </ChartCard>

        <ChartCard title="Where summaries are now" subtitle="Every summary, by step" className="md:col-span-2 xl:col-span-1">
          <BarList
            items={STATUS_STEPS.map((s) => ({
              label: s.label,
              value: summaries.by_status[s.status] ?? 0,
              color: s.status === "failed" ? "var(--urgent)" : s.status === "reviewed" ? CHART[4] : CHART[1],
            }))}
          />
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          title="AI structuring"
          subtitle={
            structuredCount
              ? `${Math.round((fallbacks / Math.max(1, structuredCount)) * 100)}% used a fallback in the ${period}`
              : `Which step turned words into a summary, ${period}`
          }
        >
          <DonutChart
            centerLabel="summaries"
            ariaLabel={ENGINES.map((e) => `${e.label}: ${stats.structured_by[e.key] ?? 0}`).join(", ")}
            slices={ENGINES.map((e) => ({ label: e.label, value: stats.structured_by[e.key] ?? 0, color: e.color }))}
          />
        </ChartCard>

        <ChartCard title="Pain levels reported" subtitle={`Highest pain on each summary, ${period}`}>
          <ColumnChart
            data={stats.pain_levels.map((p) => ({ level: String(p.level), count: p.count }))}
            xKey="level"
            series={[{ key: "count", label: "Summaries", color: CHART[1] }]}
            ariaLabel={stats.pain_levels.map((p) => `pain ${p.level}: ${p.count}`).join(", ")}
            xFormatter={(v) => v}
          />
          <p className="mt-2 text-xs text-muted">
            {formatNumber(summaries.urgent_in_period)} marked urgent by the patient in this period.
          </p>
        </ChartCard>

        <ChartCard title="New accounts" subtitle={`${formatNumber(users.new_in_period)} in the ${period}`}>
          <ColumnChart
            data={stats.signups_by_day}
            xKey="day"
            stacked
            series={SIGNUPS}
            xFormatter={formatDay}
            ariaLabel={`New accounts per day: ${sum(stats.signups_by_day.map((d) => d.registered))} with email or Google, ${sum(stats.signups_by_day.map((d) => d.guests))} guests.`}
          />
          <div className="mt-3">
            <Legend series={SIGNUPS} />
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ChartCard title="Needs attention" subtitle="Things an admin can act on">
          <ul className="flex flex-col gap-2">
            <ActionRow icon={UserCheck} label="Doctor access requests" value={users.doctor_requests} href="/admin/approvals" />
            <ActionRow icon={Stethoscope} label="Doctors not yet approved" value={users.doctors_unapproved} href="/admin/approvals" />
            <ActionRow icon={UserMinus} label="Patients with no doctor" value={users.patients_without_doctor} href="/admin/users" />
            <ActionRow icon={UserX} label="Suspended accounts" value={users.suspended} href="/admin/users" neutral />
            <ActionRow icon={Mail} label={`Contact messages, ${period}`} value={stats.contact_messages_in_period} neutral />
          </ul>
        </ChartCard>

        <ChartCard title="Admin activity" subtitle={`Audit log entries, ${period}`} action={{ href: "/admin/audit", label: "View all" }}>
          <BarList
            empty="No audit entries in this period"
            color={CHART[3]}
            items={stats.audit_actions.slice(0, 6).map((a) => ({ label: <code className="text-xs">{a.action}</code>, value: a.count }))}
          />
        </ChartCard>

        <ChartCard title="Pictogram library" subtitle="Active pictograms by group" action={{ href: "/admin/pictograms", label: "Manage" }} className="md:col-span-2 xl:col-span-1">
          <BarList
            color={CHART[4]}
            items={[
              { label: "Body parts", value: stats.pictograms.body ?? 0 },
              { label: "Pain scale", value: stats.pictograms.pain ?? 0 },
              { label: "Symptoms", value: stats.pictograms.symptom ?? 0 },
              { label: "How long", value: stats.pictograms.duration ?? 0 },
            ]}
          />
        </ChartCard>
      </div>

      <p className="flex items-center gap-2 text-xs text-muted">
        <ShieldCheck size={14} aria-hidden className="text-primary-strong" />
        Counted in the database from status, dates and settings only. Updated {formatClock(stats.generated_at)}.{" "}
        {live ? "Live: updates as summaries change." : "Refreshes every 30 seconds."}
      </p>
    </>
  );
}

function ActionRow({
  icon: Icon,
  label,
  value,
  href,
  neutral = false,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  href?: string;
  neutral?: boolean;
}) {
  const attention = !neutral && value > 0;
  const body = (
    <>
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
          attention ? "bg-warning/15 text-warning" : "bg-tint text-muted",
        )}
      >
        {attention ? <AlertTriangle size={16} aria-hidden /> : <Icon size={16} aria-hidden />}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm text-ink">{label}</span>
      <span
        className={cn(
          "min-w-8 rounded-full px-2.5 py-0.5 text-center text-sm font-semibold tabular-nums",
          attention ? "bg-warning/15 text-warning" : "bg-tint text-ink",
        )}
      >
        {formatNumber(value)}
      </span>
      {href ? <ArrowRight size={16} aria-hidden className="shrink-0 text-muted rtl:-scale-x-100" /> : null}
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="flex min-h-12 items-center gap-3 rounded-2xl px-2 transition hover:bg-tint">
          {body}
        </Link>
      ) : (
        <div className="flex min-h-12 items-center gap-3 px-2">{body}</div>
      )}
    </li>
  );
}
