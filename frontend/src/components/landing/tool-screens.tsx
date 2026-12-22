/**
 * Static, demo-safe previews of TACIT screens for the landing page carousel. No data fetching, no
 * chat, no diagnosis: each preview shows only what the patient said or what the doctor reads.
 *
 * Every screen is laid out at a fixed design size (SCREEN_W x SCREEN_H) and scaled by TabletFrame,
 * so it looks identical on phones and desktops.
 */
import {
  Angry,
  AlertTriangle,
  Annoyed,
  Check,
  CircleCheck,
  CircleHelp,
  Eraser,
  Frown,
  Laugh,
  Meh,
  Mic,
  PenLine,
  Send,
  Smile,
  Stethoscope,
  ThumbsDown,
  ThumbsUp,
  Type,
  Undo2,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const SCREEN_W = 760;
export const SCREEN_H = 400; // 16:10-ish landscape tablet

/** ARASAAC pictogram (CC BY-NC-SA, Sergio Palao). Plain <img>: tiny, static, external. */
export function Picto({ id, alt, size = 92 }: { id: number; alt: string; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://static.arasaac.org/pictograms/${id}/${id}_300.png`}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className="object-contain"
      style={{ width: size, height: size }}
    />
  );
}

export function ScreenTitle({ light, bold, note }: { light: string; bold: string; note?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h3 className="text-[28px] font-light leading-tight tracking-tight text-ink">
        {light} <span className="font-bold">{bold}</span>
      </h3>
      {note && <p className="pb-1 text-[13px] font-medium text-muted">{note}</p>}
    </div>
  );
}

/* 1. Needs Board ------------------------------------------------------------------------------ */

const NEEDS = [
  { id: 2248, label: "Water" },
  { id: 2349, label: "Food" },
  { id: 2430, label: "Bathroom" },
  { id: 2304, label: "Bed" },
  { id: 8163, label: "Medicine" },
];

export function NeedsBoardScreen() {
  return (
    <div className="flex h-full flex-col">
      <ScreenTitle light="I" bold="need…" note="Tap a picture. It is read aloud." />
      <div className="grid flex-1 grid-cols-5 gap-3">
        {NEEDS.map((n, i) => (
          <div
            key={n.label}
            className={cn(
              "relative flex flex-col items-center justify-center gap-2 rounded-[1.4rem] border-2 bg-surface p-3",
              i === 0 ? "border-primary-strong ring-4 ring-primary-strong/20" : "border-line",
            )}
          >
            {i === 0 && (
              <span className="absolute end-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary-strong text-white">
                <Check size={16} strokeWidth={3} />
              </span>
            )}
            <Picto id={n.id} alt="" />
            <span className="text-[17px] font-semibold text-ink">{n.label}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-tint px-4 py-3">
        <Volume2 size={20} className="text-primary-strong" />
        <span className="text-[16px] font-medium text-ink">“I need water.”</span>
        <span className="ms-auto text-[13px] text-muted">Reading aloud…</span>
      </div>
    </div>
  );
}

/* 2. Quick Response ---------------------------------------------------------------------------- */

const ANSWERS: { label: string; icon: LucideIcon; tone: string; chosen?: boolean }[] = [
  { label: "Yes", icon: ThumbsUp, tone: "bg-success text-white", chosen: true },
  { label: "No", icon: ThumbsDown, tone: "bg-surface text-ink border-2 border-line" },
  { label: "Not sure", icon: CircleHelp, tone: "bg-surface text-ink border-2 border-line" },
];

export function QuickResponseScreen() {
  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 rounded-2xl bg-surface px-5 py-4 shadow-sm">
        <p className="text-[13px] font-medium text-muted">Your doctor may ask</p>
        <p className="text-[22px] font-semibold text-ink">Does the pain spread to your arm?</p>
      </div>
      <div className="grid flex-1 grid-cols-3 gap-4">
        {ANSWERS.map(({ label, icon: Icon, tone, chosen }) => (
          <div
            key={label}
            className={cn(
              "relative flex flex-col items-center justify-center gap-3 rounded-[1.6rem]",
              tone,
              chosen && "ring-4 ring-success/25",
            )}
          >
            {chosen && (
              <span className="absolute end-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-success">
                <Check size={18} strokeWidth={3} />
              </span>
            )}
            <Icon size={56} strokeWidth={1.75} />
            <span className="text-[30px] font-bold">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* 3. Whiteboard -------------------------------------------------------------------------------- */

export function WhiteboardScreen() {
  return (
    <div className="flex h-full gap-4">
      <div className="flex w-16 flex-col items-center gap-3 rounded-[1.4rem] bg-surface py-4 shadow-sm">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-strong text-white">
          <PenLine size={20} />
        </span>
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-tint text-ink">
          <Eraser size={20} />
        </span>
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-tint text-ink">
          <Undo2 size={20} />
        </span>
        <span className="mt-auto h-7 w-7 rounded-full bg-primary-strong ring-2 ring-offset-2 ring-primary-strong" />
        <span className="h-7 w-7 rounded-full bg-night" />
        <span className="h-7 w-7 rounded-full bg-warning" />
      </div>
      <div className="relative flex-1 overflow-hidden rounded-[1.4rem] border-2 border-line bg-surface">
        <p className="absolute start-5 top-4 text-[14px] font-medium text-muted">Draw or write it</p>
        <svg viewBox="0 0 600 380" className="h-full w-full" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* head and shoulders */}
          <path
            d="M300 70c-48 0-80 38-80 86 0 50 34 90 80 90s80-40 80-90c0-48-32-86-80-86Z"
            className="stroke-ink"
            strokeWidth="5"
          />
          <path d="M190 360c6-60 54-96 110-96s104 36 110 96" className="stroke-ink" strokeWidth="5" />
          {/* where it hurts */}
          <path d="M266 108c10-10 24-14 34-14s24 4 34 14" className="stroke-warning" strokeWidth="6" />
          <path d="M262 100l-10-14M300 88V70M338 100l10-14" className="stroke-warning" strokeWidth="5" />
          {/* arrow + note */}
          <path d="M470 90c-40-6-80 0-112 18" className="stroke-primary-strong" strokeWidth="5" />
          <path d="M366 94l-10 16 18 2" className="stroke-primary-strong" strokeWidth="5" />
          <text x="430" y="70" className="fill-primary-strong" fontSize="30" fontFamily="var(--font-geist-sans)" fontWeight="700">
            hurts here
          </text>
          <text x="436" y="108" className="fill-primary-strong" fontSize="24" fontFamily="var(--font-geist-sans)">
            since 2 days
          </text>
        </svg>
      </div>
    </div>
  );
}

/* 4. Pain scale -------------------------------------------------------------------------------- */

const FACES: LucideIcon[] = [Laugh, Smile, Smile, Meh, Meh, Annoyed, Annoyed, Frown, Frown, Angry, Angry];
const PAIN_SELECTED = 7;

export function PainScaleScreen() {
  return (
    <div className="flex h-full flex-col">
      <ScreenTitle light="How bad is" bold="the pain?" note="0 is no pain, 10 is the worst" />
      <div className="grid grid-cols-11 gap-2">
        {FACES.map((Face, n) => {
          const selected = n === PAIN_SELECTED;
          const high = n >= 7;
          return (
            <div
              key={n}
              className={cn(
                "relative flex h-[210px] flex-col items-center justify-center gap-3 rounded-2xl border-2",
                selected
                  ? "border-warning bg-warning text-white ring-4 ring-warning/25"
                  : high
                    ? "border-warning/40 bg-surface text-warning"
                    : "border-line bg-surface text-primary-strong",
              )}
            >
              {selected && (
                <span className="absolute -top-3 flex h-7 w-7 items-center justify-center rounded-full bg-night text-white">
                  <Check size={15} strokeWidth={3} />
                </span>
              )}
              <Face size={36} strokeWidth={1.9} />
              <span className={cn("text-[24px] font-bold", !selected && "text-ink")}>{n}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-auto flex items-center gap-3 rounded-2xl border-2 border-warning bg-surface px-4 py-3">
        <AlertTriangle size={22} className="text-warning" />
        <p className="text-[16px] font-semibold text-ink">
          Pain 7/10: <span className="font-normal">high pain is shown first in your doctor&apos;s queue.</span>
        </p>
      </div>
    </div>
  );
}

/* 5. Accessibility settings -------------------------------------------------------------------- */

function Toggle({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        "relative inline-flex h-9 w-16 items-center rounded-full border-2",
        on ? "border-primary-strong bg-primary-strong" : "border-line bg-tint",
      )}
    >
      <span
        className={cn(
          "absolute flex h-7 w-7 items-center justify-center rounded-full bg-white shadow",
          on ? "start-[1.85rem] text-primary-strong" : "start-0.5",
        )}
      >
        {on && <Check size={14} strokeWidth={3} />}
      </span>
    </span>
  );
}

export function SettingsScreen() {
  return (
    <div className="flex h-full flex-col">
      <ScreenTitle light="Your" bold="way." note="Change any time" />
      <div className="grid flex-1 grid-cols-2 gap-3">
        <div className="flex flex-col justify-center rounded-[1.4rem] bg-surface p-4 shadow-sm">
          <p className="text-[15px] font-semibold text-ink">Language</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <span className="flex h-14 items-center justify-center rounded-2xl border-2 border-line text-[17px] font-semibold text-ink">
              English
            </span>
            <span
              lang="ur"
              dir="rtl"
              className="flex h-14 items-center justify-center rounded-2xl border-2 border-primary-strong bg-tint text-[20px] font-semibold text-ink"
              style={{ fontFamily: "var(--font-nastaliq), serif", lineHeight: 1.6 }}
            >
              اردو
            </span>
          </div>
        </div>
        <div className="flex flex-col justify-center rounded-[1.4rem] bg-surface p-4 shadow-sm">
          <p className="text-[15px] font-semibold text-ink">Text size</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {["text-[16px]", "text-[22px]", "text-[28px]"].map((s, i) => (
              <span
                key={s}
                className={cn(
                  "flex h-14 items-center justify-center rounded-2xl border-2 font-semibold text-ink",
                  s,
                  i === 1 ? "border-primary-strong bg-tint" : "border-line",
                )}
              >
                Aa
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between rounded-[1.4rem] bg-surface p-4 shadow-sm">
          <div>
            <p className="text-[15px] font-semibold text-ink">High contrast</p>
            <p className="text-[13px] text-muted">Stronger colors and borders</p>
          </div>
          <Toggle on={false} />
        </div>
        <div className="flex items-center justify-between rounded-[1.4rem] bg-surface p-4 shadow-sm">
          <div>
            <p className="text-[15px] font-semibold text-ink">Read aloud</p>
            <p className="text-[13px] text-muted">Your summary is read to you</p>
          </div>
          <Toggle on />
        </div>
      </div>
    </div>
  );
}

/* 6. Symptom cards and confirmation ------------------------------------------------------------ */

const ITEMS = [
  { label: "Main problem", value: "Chest pain", from: "“pain in my chest”", icon: Mic },
  { label: "How bad", value: "7 / 10", from: "Pain scale", icon: null, picto: 2633 },
  { label: "Started", value: "Yesterday", from: "“since yesterday”", icon: Mic },
  { label: "Worse with", value: "Deep breathing", from: "“when I breathe deeply”", icon: Type },
];

export function ConfirmScreen() {
  return (
    <div className="flex h-full flex-col">
      <ScreenTitle light="Is this" bold="right?" note="Check each item" />
      <div className="grid flex-1 grid-cols-2 gap-3">
        {ITEMS.map((it) => (
          <div key={it.label} className="flex items-center gap-3 rounded-[1.4rem] bg-surface p-3 shadow-sm">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted">{it.label}</p>
              <p className="text-[20px] font-bold text-ink">{it.value}</p>
              <p className="flex items-center gap-1.5 text-[13px] text-muted">
                {it.icon ? <it.icon size={14} /> : <Picto id={it.picto!} alt="" size={20} />} From your{" "}
                {it.icon ? "words" : "tap"}: {it.from}
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="inline-flex h-9 items-center gap-1 rounded-full bg-success px-3 text-[13px] font-semibold text-white">
                <Check size={14} strokeWidth={3} /> Correct
              </span>
              <span className="inline-flex h-9 items-center gap-1 rounded-full border-2 border-line px-3 text-[13px] font-semibold text-ink">
                <X size={14} strokeWidth={3} /> Wrong
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className="inline-flex h-12 items-center gap-2 rounded-full bg-surface px-4 text-[14px] font-medium text-ink shadow-sm">
          <CircleCheck size={18} className="text-success" /> All 4 checked
        </span>
        <span className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary-strong text-[17px] font-semibold text-white shadow-md">
          <Send size={18} /> Share with my doctor
        </span>
      </div>
    </div>
  );
}

/* 7. Doctor queue and provenance --------------------------------------------------------------- */

const QUEUE = [
  { name: "Amna", complaint: "Chest pain", flag: "Pain 7/10", time: "2 min ago", active: true },
  { name: "Bilal", complaint: "Dizziness", flag: null, time: "18 min ago" },
  { name: "Sara", complaint: "Cough", flag: null, time: "1 h ago" },
];

export function DoctorQueueScreen() {
  return (
    <div className="flex h-full gap-4">
      <div className="flex w-[260px] flex-col gap-2">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          <Stethoscope size={18} className="text-primary-strong" /> New summaries
        </p>
        {QUEUE.map((q) => (
          <div
            key={q.name}
            className={cn(
              "rounded-2xl border-2 bg-surface p-3",
              q.active ? "border-primary-strong" : "border-transparent shadow-sm",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[16px] font-semibold text-ink">{q.complaint}</span>
              <span className="text-[12px] text-muted">{q.time}</span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-[13px] text-muted">{q.name}</span>
              {q.flag && (
                <span className="inline-flex items-center gap-1 rounded-full bg-warning px-2 py-0.5 text-[12px] font-semibold text-white">
                  <AlertTriangle size={12} /> {q.flag}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-1 flex-col rounded-[1.4rem] bg-surface p-5 shadow-sm">
        <p className="text-[12px] font-medium uppercase tracking-wide text-muted">Main problem</p>
        <p className="text-[26px] font-bold text-ink">Chest pain</p>
        <div className="mt-3 rounded-2xl bg-tint p-3">
          <p className="text-[12px] font-medium text-muted">Patient&apos;s own words</p>
          <p
            lang="ur"
            dir="rtl"
            className="text-[18px] text-ink"
            style={{ fontFamily: "var(--font-nastaliq), serif", lineHeight: 2 }}
          >
            میرے سینے میں کل سے درد ہے
          </p>
          <p className="text-[14px] text-muted">“I have pain in my chest since yesterday”</p>
        </div>
        <div className="mt-auto flex flex-wrap gap-2">
          {[
            { icon: Mic, text: "Spoken in Urdu" },
            { icon: Type, text: "Translated by AI" },
            { icon: CircleCheck, text: "Confirmed by patient 14:02" },
          ].map(({ icon: Icon, text }) => (
            <span
              key={text}
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-line px-3 py-1 text-[13px] font-medium text-ink"
            >
              <Icon size={14} className="text-primary-strong" /> {text}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
