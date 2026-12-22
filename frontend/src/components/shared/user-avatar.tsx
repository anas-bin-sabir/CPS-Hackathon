"use client";

import type { Session } from "@supabase/supabase-js";
import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * The profile picture Google sent at sign-in (Supabase keeps it in user_metadata as `avatar_url`
 * or `picture`). Read from the signed-in user's own session only: it is never stored in
 * public.profiles, so no one else (doctor, admin) ever sees it.
 */
export function avatarUrlFrom(session: Session | null | undefined): string | null {
  const meta = session?.user.user_metadata as Record<string, unknown> | undefined;
  const url = meta?.avatar_url ?? meta?.picture;
  return typeof url === "string" && url.startsWith("https://") ? url : null;
}

export function initials(name: string | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  // Array.from keeps a non-Latin first letter (or an emoji) in one piece.
  const first = Array.from(parts[0])[0] ?? "";
  const second = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] ?? "") : "";
  return (first + second).toUpperCase();
}

/** Round avatar: the Google photo when there is one and it loads, otherwise initials. Decorative. */
export function UserAvatar({
  name,
  src,
  size = 40,
  tone = "solid",
  className,
}: {
  name: string | undefined;
  src: string | null;
  size?: number;
  /** `solid` is the blue button style; `soft` is the pale chip used inside the menu. */
  tone?: "solid" | "soft";
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = src && failedSrc !== src;

  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold",
        tone === "solid" ? "bg-primary-strong text-white" : "bg-tint text-primary-strong",
        className,
      )}
    >
      {showImage ? (
        // Plain <img>: a small remote photo; next/image would need the Google host allow-listed.
        // no-referrer: Google photo URLs can refuse requests that send a referrer.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}
