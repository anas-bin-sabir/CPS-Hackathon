"use client";

import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import type { Profile } from "@/types";

// The last profile row is kept in localStorage so a reload renders the signed-in app at once
// instead of waiting for Supabase. It is the user's own row (already readable by them through RLS)
// and nothing else. It only seeds the UI: the row is refetched in the background on every load, and
// RLS and FastAPI still decide what the user can read and write. Cleared on sign out.
const PROFILE_CACHE_PREFIX = "tacit.profile.";

function readCachedProfile(userId: string): Profile | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(PROFILE_CACHE_PREFIX + userId);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Profile | null;
    return parsed && typeof parsed === "object" && parsed.id === userId ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function writeCachedProfile(profile: Profile) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROFILE_CACHE_PREFIX + profile.id, JSON.stringify(profile));
  } catch {
    // Storage full or blocked (private mode): the cache is only a speed-up.
  }
}

function removeCachedProfile(userId: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PROFILE_CACHE_PREFIX + userId);
  } catch {
    // Storage blocked: nothing was cached.
  }
}

/** Remove every cached profile from this browser. Called on sign out. */
export function clearCachedProfiles() {
  if (typeof window === "undefined") return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(PROFILE_CACHE_PREFIX)) keys.push(key);
    }
    keys.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Storage blocked: nothing was cached.
  }
}

/** Current Supabase session, kept up to date. `undefined` while loading. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const sb = getSupabase();
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((event, s) => {
      // Covers sign-outs that don't go through useSignOut (another tab, expired refresh token).
      if (event === "SIGNED_OUT") clearCachedProfiles();
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

/** The signed-in user's own profile row (RLS: own row), seeded from the localStorage copy. */
export const profileQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await getSupabase().from("profiles").select("*").eq("id", userId!).single();
      if (error) {
        // The row is gone (account deleted): don't keep showing the cached copy on later loads.
        if (error.code === "PGRST116") removeCachedProfile(userId!);
        throw error;
      }
      const profile = data as Profile;
      writeCachedProfile(profile);
      return profile;
    },
    initialData: () => (userId ? readCachedProfile(userId) : undefined),
    // Treat the cached copy as stale, so it renders at once and is refetched straight away.
    initialDataUpdatedAt: 0,
  });

/** The signed-in user's profile, read directly from Supabase (RLS: own row). */
export function useProfile() {
  const session = useSession();
  const userId = session?.user.id;
  const query = useQuery(profileQuery(userId));
  return { session, profile: query.data, isLoading: session === undefined || (!!userId && query.isLoading), query };
}

export function useInvalidateProfile() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["profile"] });
}
