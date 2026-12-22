"use client";

import {
  BatteryFull,
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  House,
  Pause,
  Play,
  Settings2,
  Signal,
  Wifi,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  ConfirmScreen,
  DoctorQueueScreen,
  NeedsBoardScreen,
  PainScaleScreen,
  QuickResponseScreen,
  SCREEN_H,
  SCREEN_W,
  SettingsScreen,
  WhiteboardScreen,
} from "@/components/landing/tool-screens";
import { cn } from "@/lib/utils";

type Slide = { title: string; caption: string; app: string; Screen: ComponentType };

const SLIDES: Slide[] = [
  {
    title: "Needs board",
    app: "Needs",
    caption: "Big pictures for everyday needs. One tap reads it aloud.",
    Screen: NeedsBoardScreen,
  },
  {
    title: "Quick response",
    app: "Answer",
    caption: "Yes, No or Not sure, with cards large enough to hit easily.",
    Screen: QuickResponseScreen,
  },
  {
    title: "Whiteboard",
    app: "Draw",
    caption: "Draw where it hurts, or write a word or two.",
    Screen: WhiteboardScreen,
  },
  {
    title: "Pain scale",
    app: "Pain",
    caption: "0 to 10 with faces. Pain of 7 or more is flagged for the doctor.",
    Screen: PainScaleScreen,
  },
  {
    title: "Accessibility settings",
    app: "Settings",
    caption: "Language, text size, high contrast and read-aloud, set once.",
    Screen: SettingsScreen,
  },
  {
    title: "Check and share",
    app: "My summary",
    caption: "Every item shows where it came from. Nothing is sent until you share.",
    Screen: ConfirmScreen,
  },
  {
    title: "Doctor view",
    app: "Doctor",
    caption: "Flagged summaries first, each line traced to the patient's own words.",
    Screen: DoctorQueueScreen,
  },
];

const N = SLIDES.length;
const STEP_MS = 700; // slide transition
const PAUSE_MS = 3200; // rest between steps
const BEZEL = 14;
const TOP_BAR = 34;
const BOTTOM_BAR = 54;

/** Width of one tablet and the gap, from the viewport width. Neighbours clip at the edges. */
function layoutFor(viewport: number) {
  if (viewport < 640) return { w: Math.round(viewport * 0.86), gap: 14 };
  if (viewport < 1024) return { w: Math.round(viewport * 0.66), gap: 28 };
  return { w: Math.min(700, Math.round(viewport * 0.46)), gap: 44 };
}

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduce;
}

/** Dark-bezel landscape tablet. The screen is drawn at SCREEN_W and scaled to the tablet width. */
function TabletFrame({ width, app, children }: { width: number; app: string; children: ReactNode }) {
  const inner = width - BEZEL * 2;
  const totalH = TOP_BAR + SCREEN_H + BOTTOM_BAR;
  const scale = inner / SCREEN_W;
  return (
    <div
      className="rounded-[2.2rem] bg-ink shadow-[0_30px_60px_-20px_rgba(11,19,48,0.45)] [html[data-contrast=high]_&]:shadow-none"
      style={{ width, padding: BEZEL }}
    >
      <div
        className="relative overflow-hidden rounded-[1.6rem] bg-background"
        style={{ width: inner, height: totalH * scale }}
      >
        <div
          className="absolute start-0 top-0 flex origin-top-left flex-col bg-[linear-gradient(180deg,#eaf1fd_0%,#dfe7fa_100%)] [html[data-contrast=high]_&]:bg-surface"
          style={{ width: SCREEN_W, height: totalH, transform: `scale(${scale})` }}
        >
          {/* top bar */}
          <div
            className="flex items-center justify-between px-6 text-[13px] font-semibold text-ink"
            style={{ height: TOP_BAR }}
          >
            <span>9:41</span>
            <span className="rounded-full bg-surface px-3 py-0.5 text-[12px] text-muted">TACIT · {app}</span>
            <span className="flex items-center gap-1.5">
              <Signal size={14} /> <Wifi size={14} /> <BatteryFull size={16} />
            </span>
          </div>
          {/* screen content */}
          <div className="px-6 pt-1" style={{ height: SCREEN_H }}>
            {children}
          </div>
          {/* bottom utility bar */}
          <div className="flex items-center justify-center gap-4" style={{ height: BOTTOM_BAR }}>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink shadow-sm">
              <Grid2x2 size={18} />
            </span>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-strong text-white shadow-md">
              <House size={20} />
            </span>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink shadow-sm">
              <Settings2 size={18} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

const controlClass =
  "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-line bg-surface text-ink shadow-sm transition hover:border-primary-strong hover:text-primary-strong focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function ToolsCarousel() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState(1280);
  // Three copies of the slides; `pos` moves through the middle copy and jumps back after each
  // transition, so the loop never visibly rewinds.
  const [pos, setPos] = useState(N);
  const [animate, setAnimate] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const reduceMotion = useReducedMotion();
  const dragStart = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setViewport(entry.contentRect.width));
    ro.observe(el);
    setViewport(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const update = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const active = ((pos % N) + N) % N;
  const paused = hovered || focused || userPaused || hidden || reduceMotion;

  const go = useCallback((delta: number) => {
    setAnimate(true);
    setPos((p) => p + delta);
  }, []);

  const goTo = useCallback((i: number) => {
    setAnimate(true);
    setPos((p) => p - (((p % N) + N) % N) + i);
  }, []);

  // Stepped auto-advance: rest, slide, rest, slide…
  useEffect(() => {
    if (paused) return;
    const t = window.setTimeout(() => go(1), PAUSE_MS);
    return () => window.clearTimeout(t);
  }, [pos, paused, go]);

  // Re-enable the transition one frame after a silent jump.
  useEffect(() => {
    if (animate) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
    return () => cancelAnimationFrame(id);
  }, [animate]);

  function onTransitionEnd(e: React.TransitionEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget || e.propertyName !== "transform") return;
    if (pos >= 2 * N || pos < N) {
      setAnimate(false);
      setPos(N + active);
    }
  }

  const { w, gap } = layoutFor(viewport);
  const offset = viewport / 2 - w / 2 - pos * (w + gap);
  const smooth = animate && !reduceMotion;

  return (
    <section
      aria-labelledby="tools-heading"
      className="relative w-full overflow-hidden bg-[linear-gradient(180deg,#eef3fd_0%,#e7e8fb_55%,#eef3fd_100%)] py-16 sm:py-20 [html[data-contrast=high]_&]:bg-background"
    >
      <div className="mx-auto max-w-2xl px-6 text-center">
        <h2 id="tools-heading" className="text-4xl font-light leading-tight tracking-tight text-ink sm:text-5xl">
          Everything else <span className="font-bold">that&apos;s included.</span>
        </h2>
        <p className="mt-3 text-lg text-muted">
          Simple tools for people who find words hard, and a clear view for their doctor. These are previews; TACIT
          never diagnoses or gives medical advice.
        </p>
      </div>

      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="TACIT tools and views"
        className="mt-10"
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            go(1);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            go(-1);
          }
        }}
      >
        <div
          ref={viewportRef}
          className="w-full touch-pan-y overflow-hidden"
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse") dragStart.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (dragStart.current === null) return;
            const dx = e.clientX - dragStart.current;
            dragStart.current = null;
            if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          }}
          onPointerCancel={() => (dragStart.current = null)}
        >
          <div
            className="flex will-change-transform"
            style={{
              gap,
              transform: `translate3d(${offset}px,0,0)`,
              transition: smooth ? `transform ${STEP_MS}ms cubic-bezier(0.65,0,0.35,1)` : "none",
            }}
            onTransitionEnd={onTransitionEnd}
          >
            {Array.from({ length: N * 3 }, (_, i) => {
              const slide = SLIDES[i % N];
              const current = i === pos;
              return (
                <div
                  key={i}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${(i % N) + 1} of ${N}: ${slide.title}`}
                  aria-hidden={!current}
                  inert={!current}
                  className={cn(
                    "flex shrink-0 flex-col items-center gap-4 transition-opacity duration-500",
                    current ? "opacity-100" : "opacity-60 [html[data-contrast=high]_&]:opacity-100",
                  )}
                  style={{ width: w }}
                >
                  <div aria-hidden>
                    <TabletFrame width={w} app={slide.app}>
                      <slide.Screen />
                    </TabletFrame>
                  </div>
                  <div className="max-w-md px-2 text-center">
                    <h3 className="text-xl font-semibold text-ink">{slide.title}</h3>
                    <p className="mt-1 text-muted">{slide.caption}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="sr-only" aria-live={paused ? "polite" : "off"} aria-atomic>
          {`Slide ${active + 1} of ${N}: ${SLIDES[active].title}`}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 px-4">
          <button type="button" onClick={() => go(-1)} aria-label="Previous slide" className={controlClass}>
            <ChevronLeft size={22} aria-hidden />
          </button>

          <div
            className="order-first flex w-full items-center justify-center sm:order-none sm:w-auto"
            role="group"
            aria-label="Choose a slide"
          >
            {SLIDES.map((s, i) => (
              <button
                key={s.title}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Show slide ${i + 1}: ${s.title}`}
                aria-current={i === active ? "true" : undefined}
                className="group inline-flex h-12 w-12 items-center justify-center rounded-full focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring"
              >
                <span
                  aria-hidden
                  className={cn(
                    "block h-2.5 rounded-full transition-all duration-500",
                    i === active
                      ? "w-8 bg-[#1565f0] [html[data-contrast=high]_&]:bg-primary"
                      : "w-2.5 bg-muted/40 group-hover:bg-muted [html[data-contrast=high]_&]:bg-ink",
                  )}
                />
              </button>
            ))}
          </div>

          <button type="button" onClick={() => go(1)} aria-label="Next slide" className={controlClass}>
            <ChevronRight size={22} aria-hidden />
          </button>

          {!reduceMotion && (
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-label={userPaused ? "Play slideshow" : "Pause slideshow"}
              aria-pressed={userPaused}
              className={cn(controlClass, "ms-2")}
            >
              {userPaused ? <Play size={20} aria-hidden /> : <Pause size={20} aria-hidden />}
            </button>
          )}
        </div>

        <p className="mt-6 px-6 text-center text-xs text-muted">
          Pictograms: Sergio Palao, ARASAAC (arasaac.org), CC BY-NC-SA.
        </p>
      </div>
    </section>
  );
}
