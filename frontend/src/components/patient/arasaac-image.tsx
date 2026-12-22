"use client";

import { ImageOff, Shapes } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** ARASAAC pictogram by numeric id. Shows a plain icon when there is no id or the image fails to load. */
export function ArasaacImage({
  id,
  alt,
  size = 96,
  className,
}: {
  id: number | null;
  alt: string;
  size?: number;
  className?: string;
}) {
  const [failedId, setFailedId] = useState<number | null>(null);
  const failed = id !== null && failedId === id;

  if (id === null || failed) {
    const Icon = failed ? ImageOff : Shapes;
    return (
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={cn("inline-flex items-center justify-center rounded-2xl bg-tint text-primary-strong", className)}
        style={{ width: size, height: size }}
      >
        <Icon size={Math.round(size * 0.45)} aria-hidden />
      </span>
    );
  }

  return (
    // Plain <img>: ARASAAC already serves sized PNGs, so next/image optimization adds nothing here.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://static.arasaac.org/pictograms/${id}/${id}_300.png`}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedId(id)}
      className={cn("object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}
