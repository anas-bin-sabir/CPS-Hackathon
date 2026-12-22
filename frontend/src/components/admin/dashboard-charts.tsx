"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { cn } from "@/lib/utils";

/** Series colors. CSS variables, so every chart follows the light or dark theme. */
export const CHART = {
  1: "var(--chart-1)",
  2: "var(--chart-2)",
  3: "var(--chart-3)",
  4: "var(--chart-4)",
  5: "var(--chart-5)",
  grid: "var(--chart-grid)",
  muted: "var(--muted-text)",
} as const;

const shortDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
export const formatDay = (iso: string) => shortDay.format(new Date(`${iso}T00:00:00Z`));
export const formatNumber = (n: number) => new Intl.NumberFormat("en").format(n);

/* Cards ------------------------------------------------------------------------------------- */

export function ChartCard({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  /** "View all" style link in the corner. */
  action?: { href: string; label: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-[2rem] bg-surface p-5 shadow-sm ring-1 ring-line/60 sm:p-6", className)}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-sm text-muted">{subtitle}</p> : null}
        </div>
        {action ? (
          <Link
            href={action.href}
            className="-me-2 -mt-2 inline-flex min-h-12 shrink-0 items-center rounded-full px-3 text-sm font-semibold text-primary-strong transition hover:bg-tint"
          >
            {action.label}
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}

export function KpiCard({
  label,
  value,
  note,
  icon: Icon,
  tone = "primary",
  spark,
}: {
  label: string;
  value: string;
  note?: ReactNode;
  icon: LucideIcon;
  tone?: "primary" | "warning";
  /** Optional daily values drawn as a small trend line. */
  spark?: number[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-[2rem] bg-surface p-5 shadow-sm ring-1 ring-line/60">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
            tone === "warning" ? "bg-warning/15 text-warning" : "bg-primary/12 text-primary-strong dark:text-primary",
          )}
        >
          <Icon size={20} aria-hidden />
        </span>
        <p className="text-sm font-medium text-muted">{label}</p>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-3xl font-semibold tracking-tight text-ink tabular-nums">{value}</p>
          {note ? <p className="mt-1 text-xs text-muted">{note}</p> : null}
        </div>
        {spark && spark.some((v) => v > 0) ? <Sparkline values={spark} /> : null}
      </div>
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const data = values.map((v, i) => ({ i, v }));
  return (
    <div aria-hidden className="h-12 w-24 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART[1]} stopOpacity={0.35} />
              <stop offset="100%" stopColor={CHART[1]} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={CHART[1]} strokeWidth={2} fill="url(#spark-fill)" isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* Tooltip ----------------------------------------------------------------------------------- */

type TipProps = Pick<TooltipContentProps<number, string>, "active" | "payload" | "label"> & { formatLabel?: (l: string) => string };

function ChartTooltip({ active, payload, label, formatLabel }: TipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-2xl border border-line bg-surface px-3 py-2 text-xs text-ink shadow-lg">
      {label !== undefined ? <p className="mb-1 font-semibold">{formatLabel ? formatLabel(String(label)) : String(label)}</p> : null}
      <ul className="flex flex-col gap-0.5">
        {payload.map((p) => (
          <li key={String(p.dataKey ?? p.name)} className="flex items-center gap-2">
            <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: p.color ?? p.payload?.fill }} />
            <span className="text-muted">{p.name}</span>
            <span className="ms-auto ps-3 font-semibold tabular-nums">{formatNumber(Number(p.value ?? 0))}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fill: CHART.muted, fontSize: 12 },
} as const;

/* Charts ------------------------------------------------------------------------------------ */

export type Series = { key: string; label: string; color: string; dashed?: boolean };

/** Smooth area chart over days, one layer per series, like a trends panel. */
export function TrendChart({
  data,
  series,
  ariaLabel,
  height = 260,
}: {
  data: Record<string, number | string>[];
  series: Series[];
  ariaLabel: string;
  height?: number;
}) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`trend-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.32} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis dataKey="day" tickFormatter={formatDay} minTickGap={24} {...axisProps} />
          <YAxis allowDecimals={false} width={40} {...axisProps} />
          <Tooltip
            cursor={{ stroke: CHART.grid, strokeWidth: 2 }}
            content={(p) => <ChartTooltip active={p.active} payload={p.payload} label={p.label} formatLabel={formatDay} />}
          />
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2.25}
              strokeDasharray={s.dashed ? "5 4" : undefined}
              fill={`url(#trend-${s.key})`}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Stacked or single vertical bars over a category axis (days, pain levels). */
export function ColumnChart({
  data,
  xKey,
  series,
  ariaLabel,
  xFormatter,
  height = 220,
  stacked = false,
}: {
  data: Record<string, number | string>[];
  xKey: string;
  series: Series[];
  ariaLabel: string;
  xFormatter?: (v: string) => string;
  height?: number;
  stacked?: boolean;
}) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis dataKey={xKey} tickFormatter={xFormatter} minTickGap={12} {...axisProps} />
          <YAxis allowDecimals={false} width={40} {...axisProps} />
          <Tooltip
            cursor={{ fill: "var(--tint)" }}
            content={(p) => <ChartTooltip active={p.active} payload={p.payload} label={p.label} formatLabel={xFormatter} />}
          />
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              fill={s.color}
              stackId={stacked ? "stack" : undefined}
              radius={stacked && i < series.length - 1 ? [0, 0, 0, 0] : [6, 6, 0, 0]}
              maxBarSize={36}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type Slice = { label: string; value: number; color: string };

/** Donut with the total in the middle and, below it, a legend with counts and shares. */
export function DonutChart({ slices, centerLabel, ariaLabel }: { slices: Slice[]; centerLabel: string; ariaLabel: string }) {
  const total = slices.reduce((n, s) => n + s.value, 0);
  const shown = slices.filter((s) => s.value > 0);
  return (
    <div className="flex flex-col items-center gap-5">
      <div role="img" aria-label={ariaLabel} className="relative h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={shown.length ? shown : [{ label: "None", value: 1, color: CHART.grid }]}
              dataKey="value"
              nameKey="label"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={shown.length > 1 ? 2 : 0}
              stroke="none"
              isAnimationActive={false}
            >
              {(shown.length ? shown : [{ color: CHART.grid }]).map((s, i) => (
                <Cell key={i} fill={s.color} />
              ))}
            </Pie>
            {shown.length ? <Tooltip content={(p) => <ChartTooltip active={p.active} payload={p.payload} />} /> : null}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold text-ink tabular-nums">{formatNumber(total)}</span>
          <span className="text-xs text-muted">{centerLabel}</span>
        </div>
      </div>
      <ul className="flex w-full min-w-0 flex-col gap-2">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-sm">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
            <span className="min-w-0 truncate text-ink">{s.label}</span>
            <span className="ms-auto font-semibold text-ink tabular-nums">{formatNumber(s.value)}</span>
            <span className="w-11 text-end text-xs text-muted tabular-nums">{total ? `${Math.round((s.value / total) * 100)}%` : "0%"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal bars as plain HTML: readable labels of any length, and no chart to measure. */
export function BarList({
  items,
  color = CHART[1],
  empty = "Nothing yet",
}: {
  items: { label: ReactNode; value: number; hint?: string; color?: string }[];
  color?: string;
  empty?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (items.length === 0 || items.every((i) => i.value === 0)) {
    return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item, i) => (
        <li key={i}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-ink">{item.label}</span>
            <span className="font-semibold text-ink tabular-nums">
              {formatNumber(item.value)}
              {item.hint ? <span className="ms-1 text-xs font-normal text-muted">{item.hint}</span> : null}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-tint" aria-hidden>
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${(item.value / max) * 100}%`, background: item.color ?? color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Legend chips for a multi-series chart. */
export function Legend({ series }: { series: Series[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-2 text-xs text-muted">
          <span
            aria-hidden
            className="h-0.5 w-4 rounded-full"
            style={s.dashed ? { backgroundImage: `linear-gradient(90deg, ${s.color} 60%, transparent 0)`, backgroundSize: "6px 2px" } : { background: s.color }}
          />
          {s.label}
        </li>
      ))}
    </ul>
  );
}
