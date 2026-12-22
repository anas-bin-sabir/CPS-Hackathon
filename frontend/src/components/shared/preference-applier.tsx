"use client";

import { useEffect } from "react";
import { useProfile } from "@/hooks/use-profile";

/** Applies the patient's text size, contrast and language to <html> on every page. */
export function PreferenceApplier() {
  const { profile } = useProfile();
  const prefs = profile?.preferences;

  useEffect(() => {
    const html = document.documentElement;
    html.dataset.textSize = prefs?.text_size ?? "normal";
    html.dataset.contrast = prefs?.high_contrast ? "high" : "normal";
    if (prefs?.language) {
      html.lang = prefs.language;
      html.dir = ["ur", "ar", "fa", "he", "ps"].includes(prefs.language) ? "rtl" : "ltr";
    }
  }, [prefs?.text_size, prefs?.high_contrast, prefs?.language]);

  return null;
}
