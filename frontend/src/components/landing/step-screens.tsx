/**
 * Static previews for the "How it works" timeline. Same rules as tool-screens.tsx: no data, no
 * chat, no diagnosis. Every detail shown is something the patient said or tapped.
 */
import {
  Angry,
  Annoyed,
  Check,
  Frown,
  Laugh,
  Meh,
  Smile,
  CircleCheck,
  Keyboard,
  Mic,
  MessageCircleQuestion,
  PencilLine,
  Send,
  Shapes,
  ShieldCheck,
  Trash2,
  Type,
  Volume2,
  Wind,
  type LucideIcon,
} from "lucide-react";
import { Picto, ScreenTitle } from "@/components/landing/tool-screens";
import { cn } from "@/lib/utils";

const URDU = { fontFamily: "var(--font-nastaliq), serif", lineHeight: 1.9 } as const;

function Chip({ label, on, tone = "primary" }: { label: string; on?: boolean; tone?: "primary" | "warning" }) {
  return (
    <span
      className={cn(
        "inline-flex h-11 items-center justify-center gap-1.5 rounded-full border-2 px-4 text-[15px] font-semibold",
        on
          ? tone === "warning"
            ? "border-warning bg-warning text-white"
            : "border-primary-strong bg-primary-strong text-white"
          : "border-line bg-surface text-ink",
      )}
    >
      {on && <Check size={15} strokeWidth={3} />}
      {label}
    </span>
  );
}

/* 01 Check in --------------------------------------------------------------------------------- */

const MODES: { label: string; note: string; icon: LucideIcon; on?: boolean }[] = [
  { label: "Speak", note: "Say it out loud", icon: Mic, on: true },
  { label: "Type", note: "In your words", icon: Keyboard },
  { label: "Pictures", note: "Point to it", icon: Shapes },
];

export function CheckInScreen() {
  return (
    <div className="flex h-full flex-col">
      <ScreenTitle light="Hello, Amna." bold="How would you like to tell us?" />
      <div className="mb-3 grid flex-1 grid-cols-3 gap-3">
        {MODES.map(({ label, note, icon: Icon, on }) => (
          <div
            key={label}
            className={cn(
              "relative flex flex-col items-center justify-center gap-2 rounded-[1.4rem] border-2 bg-surface",
              on ? "border-primary-strong ring-4 ring-primary-strong/20" : "border-line",
            )}
          >
            {on && (
              <span className="absolute end-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-primary-strong text-white">
                <Check size={15} strokeWidth={3} />
              </span>
            )}
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tint text-primary-strong">
              <Icon size={28} />
            </span>
            <span className="text-[20px] font-bold text-ink">{label}</span>
            <span className="text-[13px] text-muted">{note}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-center justify-between rounded-[1.4rem] bg-surface px-4 py-3 shadow-sm">
          <span className="text-[15px] font-semibold text-ink">Language</span>
          <span className="flex gap-2">
            <span className="flex h-11 items-center rounded-full border-2 border-line px-4 text-[14px] font-semibold text-ink">
              English
            </span>
            <span
              lang="ur"
              dir="rtl"
              className="flex h-11 items-center rounded-full border-2 border-primary-strong bg-tint px-4 text-[17px] font-semibold text-ink"
              style={URDU}
            >
              اردو
            </span>
          </span>
        </div>
        <div className="flex items-center justify-between rounded-[1.4rem] bg-surface px-4 py-3 shadow-sm">
          <span className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <Volume2 size={18} className="text-primary-strong" /> Read aloud
          </span>
          <span className="relative inline-flex h-9 w-16 items-center rounded-full bg-primary-strong">
            <span className="absolute start-[1.85rem] flex h-7 w-7 items-center justify-center rounded-full bg-white text-primary-strong">
              <Check size={14} strokeWidth={3} />
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

/* 02 Speak, type or tap ----------------------------------------------------------------------- */

const CONCERNS: { label: string; picto?: number; icon?: LucideIcon; on?: boolean }[] = [
  { label: "Pain", picto: 2367, on: true },
  { label: "Fever", picto: 32530 },
  { label: "Nausea", picto: 38403 },
  { label: "Dizziness", picto: 35569 },
  { label: "Breathing", icon: Wind, on: true },
  { label: "Cough", picto: 3406 },
];

export function ConcernsScreen() {
  return (
    <div className="flex h-full gap-4">
      <div className="flex w-[400px] flex-col">
        <p className="mb-3 text-[22px] font-light text-ink">
          What is <span className="font-bold">bothering you?</span>
        </p>
        <div className="grid flex-1 grid-cols-3 gap-2.5">
          {CONCERNS.map(({ label, picto, icon: Icon, on }) => (
            <div
              key={label}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 rounded-2xl border-2 bg-surface",
                on ? "border-primary-strong ring-4 ring-primary-strong/15" : "border-line",
              )}
            >
              {on && (
                <span className="absolute end-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary-strong text-white">
                  <Check size={13} strokeWidth={3} />
                </span>
              )}
              {picto ? (
                <Picto id={picto} alt="" size={64} />
              ) : (
                Icon && (
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-tint text-primary-strong">
                    <Icon size={34} />
                  </span>
                )
              )}
              <span className="text-[15px] font-semibold text-ink">{label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col rounded-[1.4rem] bg-surface p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink">
            <Mic size={16} className="text-primary-strong" /> Your words
          </span>
          <span className="rounded-full bg-tint px-3 py-1 text-[12px] font-medium text-muted">Edit if needed</span>
        </div>
        <div className="mt-3 flex-1 rounded-2xl border-2 border-primary-strong p-3">
          <p lang="ur" dir="rtl" className="text-[19px] text-ink" style={URDU}>
            میرے سینے میں کل سے درد ہے، گہری سانس لینے سے بڑھ جاتا ہے
            <span className="ms-0.5 inline-block h-6 w-0.5 translate-y-1 bg-primary-strong align-baseline" />
          </p>
        </div>
        <span className="mt-3 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary-strong text-[16px] font-semibold text-white">
          <PencilLine size={17} /> Looks right, continue
        </span>
      </div>
    </div>
  );
}

/* 03 Guided details --------------------------------------------------------------------------- */

const FACES: LucideIcon[] = [Laugh, Smile, Smile, Meh, Meh, Annoyed, Annoyed, Frown, Frown, Angry, Angry];

const FACE_COLORS = (n: number, selected: boolean) =>
  selected
    ? "border-warning bg-warning text-white"
    : n >= 7
      ? "border-warning/40 bg-surface text-ink"
      : "border-line bg-surface text-ink";

export function DetailsScreen() {
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-[1.4rem] bg-surface p-4 shadow-sm">
          <p className="text-[15px] font-semibold text-ink">What does it feel like?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Chip label="Sharp" on />
            <Chip label="Dull" />
            <Chip label="Burning" />
            <Chip label="Pressure" />
          </div>
        </div>
        <div className="rounded-[1.4rem] bg-surface p-4 shadow-sm">
          <p className="text-[15px] font-semibold text-ink">When did it start?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Chip label="Today" />
            <Chip label="Yesterday" on />
            <Chip label="2–3 days" />
            <Chip label="A week +" />
          </div>
        </div>
      </div>
      <div className="flex flex-1 flex-col rounded-[1.4rem] bg-surface p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-[15px] font-semibold text-ink">How bad is it?</p>
          <p className="text-[13px] text-muted">0 is none, 10 is the worst</p>
        </div>
        <div className="mt-3 grid flex-1 grid-cols-11 gap-1.5">
          {Array.from({ length: 11 }, (_, n) => (
            <div
              key={n}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-xl border-2",
                FACE_COLORS(n, n === 7),
              )}
            >
              {(() => {
                const Face = FACES[n];
                return (
                  <Face
                    size={22}
                    strokeWidth={1.9}
                    className={n === 7 ? "text-white" : n >= 7 ? "text-warning" : "text-primary-strong"}
                  />
                );
              })()}
              <span className="text-[18px] font-bold">{n}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* 04 Confirm each item ------------------------------------------------------------------------ */

function BodyMap() {
  return (
    <svg viewBox="0 0 160 300" className="h-full" fill="none">
      <circle cx="80" cy="34" r="24" fill="#ffffff" stroke="#0b1330" strokeWidth="3" />
      <path
        d="M48 66h64l14 92-14 4-8-58v84l-8 104H84l-4-80-4 80H64l-8-104v-84l-8 58-14-4 14-92Z"
        fill="#ffffff"
        stroke="#0b1330"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* chest, selected */}
      <rect x="56" y="74" width="48" height="38" rx="12" fill="#2f55e8" opacity="0.9" />
      <path d="M70 93l7 7 13-14" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const CONFIRM_ITEMS = [
  { label: "Where", value: "Chest", from: "Body map tap", done: true },
  { label: "Main problem", value: "Chest pain", from: "“pain in my chest”", done: true },
  { label: "Started", value: "Yesterday", from: "“since yesterday”", done: false },
];

export function ConfirmItemsScreen() {
  return (
    <div className="flex h-full gap-4">
      <div className="flex w-[170px] flex-col items-center rounded-[1.4rem] bg-surface p-3 shadow-sm">
        <p className="text-[13px] font-semibold text-ink">Where it hurts</p>
        <div className="mt-1 flex-1">
          <BodyMap />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2.5">
        {CONFIRM_ITEMS.map((it) => (
          <div key={it.label} className="flex items-center gap-3 rounded-[1.2rem] bg-surface px-4 py-2.5 shadow-sm">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{it.label}</p>
              <p className="text-[18px] font-bold text-ink">{it.value}</p>
              <p className="text-[12px] text-muted">From: {it.from}</p>
            </div>
            <span
              className={cn(
                "inline-flex h-10 items-center gap-1 rounded-full px-3 text-[13px] font-semibold",
                it.done ? "bg-success text-white" : "border-2 border-primary-strong text-primary-strong",
              )}
            >
              <Check size={14} strokeWidth={3} /> {it.done ? "Confirmed" : "Confirm"}
            </span>
            <span className="inline-flex h-10 items-center gap-1 rounded-full border-2 border-line px-3 text-[13px] font-semibold text-ink">
              <Trash2 size={14} /> Remove
            </span>
          </div>
        ))}
        <div className="mt-auto flex items-start gap-3 rounded-[1.2rem] border-2 border-dashed border-primary-strong/50 bg-tint px-4 py-3">
          <MessageCircleQuestion size={20} className="mt-0.5 shrink-0 text-primary-strong" />
          <div>
            <p className="text-[13px] font-semibold text-ink">Your doctor may ask</p>
            <p className="text-[15px] text-ink">Does the pain spread to the arm, jaw or back?</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* 05 Review and share ------------------------------------------------------------------------- */

const FINAL = [
  { label: "Main problem", value: "Chest pain", tag: "Spoken", icon: Mic },
  { label: "Where", value: "Chest", tag: "Pictogram", icon: Shapes },
  { label: "How bad", value: "7 / 10", tag: "Pictogram", icon: Shapes },
  { label: "Started", value: "Yesterday", tag: "Edited by you", icon: PencilLine },
  { label: "Feels", value: "Sharp", tag: "Typed", icon: Type },
  { label: "Worse with", value: "Deep breaths", tag: "Spoken", icon: Mic },
];

export function ShareScreen() {
  return (
    <div className="flex h-full flex-col">
      <ScreenTitle light="Your" bold="summary." note="Shown in your language" />
      <div className="grid flex-1 grid-cols-3 gap-2.5">
        {FINAL.map(({ label, value, tag, icon: Icon }) => (
          <div key={label} className="flex flex-col justify-between rounded-[1.2rem] bg-surface p-3 shadow-sm">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</p>
              <p className="text-[19px] font-bold text-ink">{value}</p>
            </div>
            <span className="inline-flex w-fit items-center gap-1 rounded-full border-2 border-line px-2.5 py-0.5 text-[12px] font-medium text-ink">
              <Icon size={12} className="text-primary-strong" /> {tag}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className="inline-flex h-12 items-center gap-2 rounded-full bg-surface px-4 text-[13px] font-medium text-ink shadow-sm">
          <ShieldCheck size={17} className="text-success" /> Nothing is sent until you tap Share
        </span>
        <span className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary-strong text-[17px] font-semibold text-white shadow-md">
          <Send size={18} /> Share with my doctor
        </span>
        <span className="inline-flex h-12 items-center gap-1.5 rounded-full bg-success/10 px-4 text-[13px] font-semibold text-success">
          <CircleCheck size={16} /> 6 of 6 checked
        </span>
      </div>
    </div>
  );
}
