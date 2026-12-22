"use client";

import { useState, type KeyboardEvent } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

// Front view. The patient's right side is on the viewer's left, like looking at someone.
export const BODY_REGIONS = [
  { slug: "head", label: "Head", shape: { kind: "circle", cx: 120, cy: 44, r: 36 }, check: [120, 44] },
  { slug: "chest", label: "Chest", shape: { kind: "rect", x: 72, y: 88, w: 96, h: 80, rx: 20 }, check: [120, 128] },
  { slug: "stomach", label: "Stomach", shape: { kind: "rect", x: 76, y: 172, w: 88, h: 72, rx: 16 }, check: [120, 208] },
  { slug: "right-arm", label: "Right arm", shape: { kind: "rect", x: 22, y: 92, w: 46, h: 156, rx: 23 }, check: [45, 170] },
  { slug: "left-arm", label: "Left arm", shape: { kind: "rect", x: 172, y: 92, w: 46, h: 156, rx: 23 }, check: [195, 170] },
  { slug: "right-leg", label: "Right leg", shape: { kind: "rect", x: 74, y: 248, w: 44, h: 184, rx: 22 }, check: [96, 340] },
  { slug: "left-leg", label: "Left leg", shape: { kind: "rect", x: 122, y: 248, w: 44, h: 184, rx: 22 }, check: [144, 340] },
] as const;

export type BodyRegionSlug = (typeof BODY_REGIONS)[number]["slug"];

/**
 * Tappable body outline. Each region is a keyboard-operable toggle button (role=button, aria-pressed).
 * Selected regions get a thick outline and a checkmark, so state never relies on color alone.
 * The figure is always laid out left to right, even in Urdu, so the patient's left arm stays on
 * the same side of the drawing. Only the labels are translated.
 */
export function BodyMap({
  isSelected,
  onToggle,
  labelFor,
}: {
  isSelected: (slug: BodyRegionSlug) => boolean;
  onToggle: (slug: BodyRegionSlug) => void;
  labelFor?: (slug: BodyRegionSlug, fallback: string) => string;
}) {
  const t = useT();
  const [focused, setFocused] = useState<BodyRegionSlug | null>(null);

  function onKey(e: KeyboardEvent, slug: BodyRegionSlug) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onToggle(slug);
    }
  }

  return (
    <div dir="ltr" className="relative mx-auto w-full max-w-xs sm:max-w-sm">
      <svg
        viewBox="0 0 240 440"
        className="h-auto w-full touch-manipulation select-none"
        role="group"
        aria-label={t("body.aria")}
      >
        {/* Neck, decorative */}
        <rect x="106" y="76" width="28" height="16" rx="6" className="fill-line" aria-hidden />
        {BODY_REGIONS.map((r) => {
          const selected = isSelected(r.slug);
          const label = labelFor?.(r.slug, r.label) ?? r.label;
          const isFocused = focused === r.slug;
          const shapeClass = cn(
            "cursor-pointer transition-colors active:opacity-70",
            selected ? "fill-primary-strong stroke-ink" : "fill-tint stroke-primary-strong/50 hover:fill-line",
          );
          const strokeWidth = selected ? 5 : 2;
          return (
            <g
              key={r.slug}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={label}
              onClick={() => onToggle(r.slug)}
              onKeyDown={(e) => onKey(e, r.slug)}
              onFocus={() => setFocused(r.slug)}
              onBlur={() => setFocused(null)}
              className="outline-none"
            >
              <title>{label}</title>
              {r.shape.kind === "circle" ? (
                <circle cx={r.shape.cx} cy={r.shape.cy} r={r.shape.r} className={shapeClass} strokeWidth={strokeWidth} />
              ) : (
                <rect
                  x={r.shape.x}
                  y={r.shape.y}
                  width={r.shape.w}
                  height={r.shape.h}
                  rx={r.shape.rx}
                  className={shapeClass}
                  strokeWidth={strokeWidth}
                />
              )}
              {isFocused &&
                (r.shape.kind === "circle" ? (
                  <circle
                    cx={r.shape.cx}
                    cy={r.shape.cy}
                    r={r.shape.r + 5}
                    fill="none"
                    className="stroke-ring"
                    strokeWidth={3}
                    strokeDasharray="6 4"
                    aria-hidden
                  />
                ) : (
                  <rect
                    x={r.shape.x - 4}
                    y={r.shape.y - 4}
                    width={r.shape.w + 8}
                    height={r.shape.h + 8}
                    rx={r.shape.rx + 4}
                    fill="none"
                    className="stroke-ring"
                    strokeWidth={3}
                    strokeDasharray="6 4"
                    aria-hidden
                  />
                ))}
              {selected && (
                <g aria-hidden transform={`translate(${r.check[0] - 14} ${r.check[1] - 14})`}>
                  <circle cx="14" cy="14" r="14" className="fill-white stroke-ink" strokeWidth={2} />
                  <path d="M7.5 14.5l4 4 9-9" fill="none" className="stroke-ink" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 flex justify-between px-1 text-xs font-semibold text-muted">
        <span dir="auto">{t("body.yourRight")}</span>
        <span dir="auto">{t("body.yourLeft")}</span>
      </div>
    </div>
  );
}
