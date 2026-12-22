/**
 * Base URL of the FastAPI backend.
 *
 * In local development NEXT_PUBLIC_API_URL is usually http://localhost:8000. When the app is opened
 * from another device on the same network (a phone at http://192.168.x.x:3000), "localhost" would
 * mean the phone itself, so the host is swapped for the one the page was loaded from. Deployed URLs
 * (https://...) are never changed.
 */
const CONFIGURED = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function apiBaseUrl(): string {
  if (typeof window === "undefined") return CONFIGURED;
  try {
    const url = new URL(CONFIGURED);
    const pageHost = window.location.hostname;
    if (LOOPBACK.has(url.hostname) && !LOOPBACK.has(pageHost)) {
      url.hostname = pageHost;
      return url.toString().replace(/\/$/, "");
    }
  } catch {
    // Not a valid URL: use it as configured.
  }
  return CONFIGURED;
}
