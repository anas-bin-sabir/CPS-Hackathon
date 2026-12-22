"use client";

import { ArrowRight, Info } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import Link from "next/link";
import type { ComponentType } from "react";
import { FluidTabletFrame } from "@/components/landing/tablet-frame";
import {
  CheckInScreen,
  ConcernsScreen,
  ConfirmItemsScreen,
  DetailsScreen,
  ShareScreen,
} from "@/components/landing/step-screens";
import { cn } from "@/lib/utils";

type Step = { title: string; text: string; app: string; preview: string; Screen: ComponentType };

const STEPS: Step[] = [
  {
    title: "Begin with a simple introduction and check in",
    text: "Pick how you like to communicate: speak, type or tap pictures. Choose your language and whether TACIT reads things aloud.",
    app: "Check in",
    preview: "Check-in screen with Speak, Type and Pictures choices, a language choice and a read-aloud switch.",
    Screen: CheckInScreen,
  },
  {
    title: "Speak, type, or tap pictograms",
    text: "Say it in your own words and language, or tap what you feel. You can fix the transcript before anything else happens.",
    app: "Tell us",
    preview:
      "Grid of concerns such as pain, fever, nausea, dizziness and breathing, next to an editable Urdu transcript.",
    Screen: ConcernsScreen,
  },
  {
    title: "Answer guided symptom details",
    text: "Simple choices for what it feels like, when it started and how bad it is. Each tap fills in a detail directly, with no guessing.",
    app: "Details",
    preview: "Choices for how the pain feels and when it started, and a 0 to 10 face scale with 7 selected.",
    Screen: DetailsScreen,
  },
  {
    title: "Confirm each item together",
    text: "Every item shows the words or picture it came from. Confirm it or remove it. Missing details become questions for your doctor.",
    app: "Check",
    preview:
      "Body map with the chest selected, items with Confirm and Remove buttons, and a 'Your doctor may ask' question.",
    Screen: ConfirmItemsScreen,
  },
  {
    title: "Review and share the summary",
    text: "See the summary in your language, with where each line came from. Your doctor receives it only when you tap Share.",
    app: "My summary",
    preview: "Summary cards tagged Spoken, Pictogram, Typed or Edited by you, and a 'Share with my doctor' button.",
    Screen: ShareScreen,
  },
];

function StepCard({ index, step, last }: { index: number; step: Step; last: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-primary p-7 text-white shadow-[0_24px_48px_-20px_rgba(21,101,240,0.55)] sm:p-8 [html[data-contrast=high]_&]:shadow-none [html[data-contrast=high]_&]:ring-2 [html[data-contrast=high]_&]:ring-ink">
      {/* subtle grid accent in the corner; hidden in high contrast */}
      <svg
        aria-hidden
        className="pointer-events-none absolute -end-6 -top-6 h-40 w-40 text-white/15 [html[data-contrast=high]_&]:hidden"
        viewBox="0 0 160 160"
        fill="none"
      >
        <defs>
          <pattern id={`grid-${index}`} width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M16 0H0V16" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="160" height="160" rx="32" fill={`url(#grid-${index})`} />
      </svg>
      <p className="text-6xl font-extralight leading-none tracking-tight text-white/80 [html[data-contrast=high]_&]:text-white">
        {String(index + 1).padStart(2, "0")}
      </p>
      <h3 className="mt-4 text-2xl font-bold leading-snug">{step.title}</h3>
      <p className="mt-3 text-white/90 [html[data-contrast=high]_&]:text-white">{step.text}</p>
      {last && (
        <Link
          href="/login"
          className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 font-semibold text-primary-strong shadow-sm transition hover:bg-tint focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Try it as a guest <ArrowRight size={18} aria-hidden />
        </Link>
      )}
    </div>
  );
}

export function HowItWorks() {
  return (
    <section
      aria-labelledby="how-heading"
      className="relative w-full bg-[linear-gradient(180deg,#eef3fd_0%,#e9ebfb_50%,#eef3fd_100%)] py-16 sm:py-24 [html[data-contrast=high]_&]:bg-background"
    >
      <div className="mx-auto max-w-2xl px-6 text-center">
        <p
          role="note"
          className="mx-auto mb-6 inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-medium text-ink"
        >
          <Info size={16} className="text-primary-strong" aria-hidden />
          Demo only, don&apos;t enter real medical information.
        </p>
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary-strong">TACIT workflow</p>
        <h2 id="how-heading" className="mt-3 text-4xl font-light leading-tight tracking-tight text-ink sm:text-5xl">
          How it <span className="font-bold">works</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-balance text-lg text-muted">
          You describe how you feel, your way, and TACIT turns it into a clear summary. No chat and no diagnosis: you
          check every item before your doctor sees it.
        </p>
      </div>

      <MotionConfig reducedMotion="user">
        <ol className="relative mx-auto mt-14 max-w-6xl px-6">
          {/* the spine: centred on desktop, hidden on mobile */}
          <span
            aria-hidden
            className="absolute bottom-10 start-1/2 top-10 hidden w-0.5 -translate-x-1/2 rounded-full bg-primary/25 md:block [html[data-contrast=high]_&]:bg-ink"
          />
          {STEPS.map((step, i) => {
            const tabletFirst = i % 2 === 0;
            const id = `how-step-${i + 1}`;
            return (
              <motion.li
                key={step.title}
                id={id}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="relative grid scroll-mt-24 items-center gap-6 py-6 md:grid-cols-[1fr_5rem_1fr] md:gap-0 md:py-10"
              >
                {/* tablet */}
                <div className={cn("md:pe-4", tabletFirst ? "md:order-1" : "md:order-3 md:pe-0 md:ps-4")}>
                  <p className="sr-only">{step.preview}</p>
                  <div aria-hidden>
                    <FluidTabletFrame app={step.app} maxWidth={560}>
                      <step.Screen />
                    </FluidTabletFrame>
                  </div>
                </div>

                {/* node marker: a 48px link to this step, so keyboard users can jump between steps */}
                <div className="hidden justify-center md:order-2 md:flex">
                  <a
                    href={`#${id}`}
                    aria-label={`Step ${i + 1}: ${step.title}`}
                    className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border-4 border-surface bg-primary-strong text-sm font-bold text-white shadow-md transition hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring [html[data-contrast=high]_&]:border-ink"
                  >
                    {i + 1}
                  </a>
                </div>

                {/* step card */}
                <div className={cn("order-first", tabletFirst ? "md:order-3 md:ps-4" : "md:order-1 md:pe-4")}>
                  <StepCard index={i} step={step} last={i === STEPS.length - 1} />
                </div>
              </motion.li>
            );
          })}
        </ol>
      </MotionConfig>
    </section>
  );
}
