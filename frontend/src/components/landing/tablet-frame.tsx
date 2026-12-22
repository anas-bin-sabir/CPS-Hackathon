"use client";

import { BatteryFull, Grid2x2, House, Settings2, Signal, Wifi } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { SCREEN_H, SCREEN_W } from "@/components/landing/tool-screens";

const BEZEL = 14;
const TOP_BAR = 34;
const BOTTOM_BAR = 54;

/**
 * Dark-bezel landscape tablet for the landing page. The screen is drawn at a fixed design size
 * (SCREEN_W x SCREEN_H) and scaled to the tablet width, so previews look the same on every device.
 * Purely decorative: callers hide it from assistive technology and describe it in text instead.
 */
export function TabletFrame({ width, app, children }: { width: number; app: string; children: ReactNode }) {
  const inner = Math.max(0, width - BEZEL * 2);
  const totalH = TOP_BAR + SCREEN_H + BOTTOM_BAR;
  const scale = inner / SCREEN_W;
  return (
    <div
      className="rounded-[2.2rem] bg-night shadow-[0_30px_60px_-20px_rgba(11,19,48,0.45)] [html[data-contrast=high]_&]:shadow-none"
      style={{ width, padding: BEZEL }}
    >
      <div
        className="relative overflow-hidden rounded-[1.6rem] bg-background"
        style={{ width: inner, height: totalH * scale }}
      >
        <div
          className="absolute start-0 top-0 flex origin-top-left flex-col bg-[linear-gradient(180deg,#eaf1fd_0%,#dfe7fa_100%)] dark:bg-[linear-gradient(180deg,#17181c_0%,#121316_100%)] [html[data-contrast=high]_&]:bg-surface"
          style={{ width: SCREEN_W, height: totalH, transform: `scale(${scale})` }}
        >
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
          <div className="px-6 pt-1" style={{ height: SCREEN_H }}>
            {children}
          </div>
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

/** A TabletFrame that fills its container's width (up to maxWidth). */
export function FluidTabletFrame({
  app,
  maxWidth = 640,
  children,
}: {
  app: string;
  maxWidth?: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.min(maxWidth, entry.contentRect.width)));
    ro.observe(el);
    setWidth(Math.min(maxWidth, el.clientWidth));
    return () => ro.disconnect();
  }, [maxWidth]);
  return (
    <div ref={ref} className="flex w-full justify-center">
      {width > 0 && (
        <TabletFrame width={width} app={app}>
          {children}
        </TabletFrame>
      )}
    </div>
  );
}
