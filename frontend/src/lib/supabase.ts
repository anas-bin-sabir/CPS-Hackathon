"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Publishable key only. It is public by design; RLS limits what each user can read.
// Browsers have no write grants. All writes go through FastAPI (see lib/api.ts).
let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error("Supabase URL or publishable key is not set");
    client = createClient(url, key);
  }
  return client;
}
