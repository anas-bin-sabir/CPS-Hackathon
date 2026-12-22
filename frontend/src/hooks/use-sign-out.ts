"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { clearCachedProfiles } from "@/hooks/use-profile";
import { getSupabase } from "@/lib/supabase";
import { useInputSession } from "@/store/session";

/**
 * Signs out, clears cached queries, the cached profile and the in-progress input session, and puts the page back to
 * the default language, direction and text size so the sign-in screen isn't shown in the last
 * patient's settings.
 */
export function useSignOut() {
  const router = useRouter();
  const qc = useQueryClient();
  const resetSession = useInputSession((s) => s.reset);
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    try {
      await getSupabase().auth.signOut();
    } finally {
      clearCachedProfiles();
      qc.clear();
      resetSession();
      const html = document.documentElement;
      html.lang = "en";
      html.dir = "ltr";
      html.dataset.textSize = "normal";
      html.dataset.contrast = "normal";
      router.replace("/login");
    }
  }

  return { signOut, signingOut };
}
