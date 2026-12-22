import type { AuthError } from "@supabase/supabase-js";

/** Plain-language messages for Supabase Auth errors. */
export function authErrorMessage(error: AuthError): string {
  // No response at all (offline, DNS, blocked): supabase-js returns this instead of throwing.
  if (error.name === "AuthRetryableFetchError" || error.status === 0) {
    return "Can't reach the server. Check your connection and try again.";
  }
  switch (error.code) {
    case "invalid_credentials":
      return "That email and password don't match. Please try again.";
    case "user_already_exists":
    case "email_exists":
      return "There's already an account with this email. Please sign in instead.";
    case "weak_password":
      return "Please choose a longer password (at least 8 characters).";
    case "email_not_confirmed":
      return "This account still needs email confirmation. Ask the team to turn off \"Confirm email\" for the demo.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many attempts from this network. Please wait a little, or use Try as patient.";
    case "anonymous_provider_disabled":
      return "Guest sign-in is turned off. Please use email and password.";
    case "otp_expired":
      return "That demo sign-in link expired. Please tap Try as doctor again.";
    default:
      return error.status === 429
        ? "Too many attempts from this network. Please wait a little, or use Try as patient."
        : "Something went wrong. Please try again.";
  }
}
