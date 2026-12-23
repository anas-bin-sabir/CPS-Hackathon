"use client";

import { useEffect } from "react";
import { warmUpApi } from "@/lib/api";

/** Wakes the API (Render's free plan sleeps) as soon as a sign-in or app screen opens. Renders nothing. */
export function ApiWarmUp() {
  useEffect(() => {
    warmUpApi();
  }, []);
  return null;
}
