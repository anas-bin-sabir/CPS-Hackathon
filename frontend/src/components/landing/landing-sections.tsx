import {
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  EarOff,
  EyeOff,
  FileSearch,
  HeartHandshake,
  Info,
  Languages,
  Mic,
  MicOff,
  Quote,
  Shapes,
  ShieldCheck,
  Stethoscope,
  Type,
  UserCog,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { IconBadge, InfoCard, Section, SectionHeader } from "@/components/landing/section";

const primaryCta =
  "inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-primary-strong px-7 font-semibold text-white shadow-md shadow-primary-strong/20 transition hover:bg-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";
const secondaryCta =
  "inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-surface px-7 font-semibold text-ink ring-1 ring-line transition hover:bg-tint focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

/* 1. Hero ------------------------------------------------------------------------------------- */

const SUMMARY = [
  { label: "Main problem", value: "Chest pain", icon: Mic, from: "Spoken" },
  { label: "How bad", value: "7 / 10", icon: Shapes, from: "Pictogram" },
  { label: "Started", value: "Yesterday", icon: Mic, from: "Spoken" },
  { label: "Worse with", value: "Deep breaths", icon: Type, from: "Typed" },
];

export function Hero() {
  return (
    <Section id="top" tone="tint" labelledBy="hero-heading" className="pt-12 sm:pt-16">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <p
            role="note"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-medium text-ink"
          >
            <Info size={16} className="text-primary-strong" aria-hidden />
            Demo only, don&apos;t enter real medical information.
          </p>
          <h1 id="hero-heading" className="mt-6 text-5xl font-light leading-[1.05] tracking-tight text-ink sm:text-6xl">
            Say it your way.
            <br />
            <span className="font-bold">Be understood.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            TACIT helps people with speech difficulties, disabilities or limited English describe how they feel by
            speaking, typing or tapping pictures, in their own language. It becomes a clear summary that you check
            before your doctor sees it.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login" className={primaryCta}>
              Try as patient <ArrowRight size={18} aria-hidden />
            </Link>
            <Link href="/login" className={secondaryCta}>
              <Stethoscope size={18} aria-hidden /> Try as doctor
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap gap-2 text-sm font-medium text-ink">
            {["No chat window", "No diagnosis", "You confirm every item"].map((t) => (
              <li
                key={t}
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-surface px-4 ring-1 ring-line"
              >
                <BadgeCheck size={16} className="text-success" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div
          aria-label="Example summary"
          role="img"
          className="rounded-[2.2rem] bg-primary p-6 text-white shadow-[0_30px_60px_-24px_rgba(21,101,240,0.6)] sm:p-7 [html[data-contrast=high]_&]:shadow-none [html[data-contrast=high]_&]:ring-2 [html[data-contrast=high]_&]:ring-ink"
        >
          <div aria-hidden>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink">
                <UserRound size={16} className="text-primary-strong" /> Amna&apos;s summary
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium [html[data-contrast=high]_&]:bg-ink">
                <ShieldCheck size={15} /> Confirmed by patient
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {SUMMARY.map(({ label, value, icon: Icon, from }) => (
                <div key={label} className="rounded-3xl bg-white/15 p-4 [html[data-contrast=high]_&]:bg-ink">
                  <p className="text-xs text-white/75 [html[data-contrast=high]_&]:text-white">{label}</p>
                  <p className="mt-5 text-xl font-semibold">{value}</p>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-white/80 [html[data-contrast=high]_&]:text-white">
                    <Icon size={12} /> {from}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-3xl bg-white p-4 text-ink">
              <p className="text-xs font-medium text-muted">In her own words</p>
              <p
                lang="ur"
                dir="rtl"
                className="mt-1 text-lg"
                style={{ fontFamily: "var(--font-nastaliq), serif", lineHeight: 2 }}
              >
                میرے سینے میں کل سے درد ہے
              </p>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}

/* 2. Why TACIT -------------------------------------------------------------------------------- */

const PROBLEMS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: MicOff,
    title: "Hard to describe",
    text: "After a stroke, with aphasia or a speech difficulty, the words a doctor needs can be the hardest to find.",
  },
  {
    icon: Languages,
    title: "Lost in translation",
    text: "With limited English, details like when it started or what makes it worse get dropped or misunderstood.",
  },
  {
    icon: EyeOff,
    title: "No way to check",
    text: "Patients rarely see what the doctor wrote down, so a misunderstanding can go unnoticed.",
  },
];

export function WhyTacit() {
  return (
    <Section id="problem" tone="plain" labelledBy="problem-heading">
      <SectionHeader
        id="problem-heading"
        eyebrow="Why TACIT"
        light="Being heard"
        bold="shouldn't depend on words."
        subtitle="When describing symptoms is hard, doctors work from incomplete information. TACIT closes that gap."
      />
      <ul className="mx-auto mt-12 grid max-w-6xl gap-4 px-6 md:grid-cols-3">
        {PROBLEMS.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <InfoCard className="h-full">
              <IconBadge>
                <Icon size={22} aria-hidden />
              </IconBadge>
              <h3 className="mt-5 text-xl font-semibold text-ink">{title}</h3>
              <p className="mt-2 text-muted">{text}</p>
            </InfoCard>
          </li>
        ))}
      </ul>
      <figure className="mx-auto mt-10 max-w-3xl px-6 text-center">
        <Quote size={28} className="mx-auto text-primary-strong" aria-hidden />
        <blockquote className="mt-3 text-2xl font-light leading-snug text-ink sm:text-3xl">
          The patient says it their way. The doctor reads it their way.{" "}
          <span className="font-bold">The patient confirms they match.</span>
        </blockquote>
      </figure>
    </Section>
  );
}

/* 5. Who it's for ----------------------------------------------------------------------------- */

const ROLES: { icon: LucideIcon; title: string; points: string[] }[] = [
  {
    icon: HeartHandshake,
    title: "Patients",
    points: [
      "Speak, type or tap pictures, in English or Urdu",
      "Large text, high contrast and read-aloud",
      "See every item before anything is shared",
    ],
  },
  {
    icon: Stethoscope,
    title: "Doctors",
    points: [
      "A queue with urgent and high-pain summaries first",
      "Each line traced to the patient's own words",
      "The patient's communication needs up front",
    ],
  },
  {
    icon: UserCog,
    title: "Administrators",
    points: [
      "Approve doctors and manage access",
      "Keep the pictogram library up to date",
      "An audit log of who viewed which summary",
    ],
  },
];

export function WhoItsFor() {
  return (
    <Section id="roles" tone="tint" labelledBy="roles-heading">
      <SectionHeader
        id="roles-heading"
        eyebrow="Who it's for"
        light="Built for everyone"
        bold="in the room."
        subtitle="One shared summary, shown to each person in the form they need."
      />
      <ul className="mx-auto mt-12 grid max-w-6xl gap-4 px-6 md:grid-cols-3">
        {ROLES.map(({ icon: Icon, title, points }, i) => (
          <li key={title}>
            <InfoCard className="h-full">
              <IconBadge tone={i === 0 ? "blue" : "tint"}>
                <Icon size={22} aria-hidden />
              </IconBadge>
              <h3 className="mt-5 text-xl font-semibold text-ink">{title}</h3>
              <ul className="mt-3 space-y-2">
                {points.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-muted">
                    <BadgeCheck size={18} className="mt-0.5 shrink-0 text-primary-strong" aria-hidden /> {p}
                  </li>
                ))}
              </ul>
            </InfoCard>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* 6. Privacy and safety ----------------------------------------------------------------------- */

const SAFEGUARDS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: ShieldCheck,
    title: "You confirm first",
    text: "Nothing reaches a doctor until you check each item and tap Share.",
  },
  {
    icon: FileSearch,
    title: "Evidence for every line",
    text: "Each item links to your words or taps. Items without evidence are dropped.",
  },
  {
    icon: BadgeCheck,
    title: "No diagnosis",
    text: "TACIT only translates and structures what you said. It never gives medical advice.",
  },
  { icon: EarOff, title: "Audio isn't kept", text: "Recordings are turned into text and then discarded." },
  { icon: EyeOff, title: "No trackers", text: "No analytics or session recording, and a nickname is all we ask for." },
  {
    icon: UserCog,
    title: "Every view is logged",
    text: "Only your assigned doctor can open your summary, and each view is recorded.",
  },
];

export function PrivacySafety() {
  return (
    <Section id="trust" tone="plain" labelledBy="trust-heading">
      <SectionHeader
        id="trust-heading"
        eyebrow="Privacy and safety"
        light="Safe by"
        bold="design."
        subtitle="The rules that keep the patient in control are built into the app, not left to good intentions."
      />
      <ul className="mx-auto mt-12 grid max-w-6xl gap-4 px-6 sm:grid-cols-2 lg:grid-cols-3">
        {SAFEGUARDS.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <InfoCard className="flex h-full gap-4">
              <IconBadge>
                <Icon size={22} aria-hidden />
              </IconBadge>
              <div>
                <h3 className="text-lg font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-muted">{text}</p>
              </div>
            </InfoCard>
          </li>
        ))}
      </ul>
      <p className="mx-auto mt-10 max-w-3xl px-6 text-center text-sm text-muted">
        Built with MedGemma 2 (structuring), Whisper (speech to text), Gemini (translation) and ARASAAC pictograms.
      </p>
    </Section>
  );
}

/* 7. FAQ -------------------------------------------------------------------------------------- */

const FAQS = [
  {
    q: "Does TACIT diagnose me or give medical advice?",
    a: "No. TACIT only turns what you said or tapped into a clear summary for your doctor. There is no chat and no diagnosis.",
  },
  {
    q: "Which languages can I use?",
    a: "You can speak or type in many languages. The app's buttons and screens are in English and Urdu for now, and your summary is shown back to you in your language.",
  },
  {
    q: "What if TACIT gets something wrong?",
    a: "You see every item before it is shared. You can edit it, remove it, or mark it wrong, and wrong items are never sent.",
  },
  {
    q: "Is my voice recording saved?",
    a: "No. Audio is turned into text and then discarded. Only the text you approve is kept.",
  },
  {
    q: "Can I try it without signing up?",
    a: "Yes. Tap Try as patient or Try as doctor to explore with a guest account. Please use made-up details: this is a demo.",
  },
];

export function Faq() {
  return (
    <Section id="faq" tone="tint" labelledBy="faq-heading">
      <SectionHeader
        id="faq-heading"
        eyebrow="FAQ"
        light="Questions,"
        bold="answered."
        subtitle="Short answers to what people ask most."
      />
      <div className="mx-auto mt-12 max-w-3xl space-y-3 px-6">
        {FAQS.map(({ q, a }) => (
          <details
            key={q}
            className="group rounded-[1.6rem] bg-surface shadow-sm ring-1 ring-line open:ring-primary-strong [html[data-contrast=high]_&]:shadow-none [html[data-contrast=high]_&]:ring-2 [html[data-contrast=high]_&]:ring-ink"
          >
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-[1.6rem] px-6 py-4 text-lg font-semibold text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown
                size={22}
                aria-hidden
                className="shrink-0 text-primary-strong transition-transform group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <p className="px-6 pb-5 text-muted">{a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
