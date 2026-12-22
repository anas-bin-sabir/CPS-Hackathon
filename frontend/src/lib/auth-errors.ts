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
      // Turning off "Confirm email" in Supabase only affects new sign-ups. Accounts created before
      // that stay unconfirmed until confirmed in the dashboard (see README, "Running locally").
      return "This account was created before email confirmation was turned off, so it isn't confirmed yet. Use a new email, or tap Try as patient.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many attempts from this network. Please wait a little, or use Try as patient.";
    case "anonymous_provider_disabled":
      return "Guest sign-in is turned off. Please use email and password.";
    case "same_password":
      return "Your new password must be different from the old one.";
    case "provider_disabled":
    case "validation_failed":
      return "Google sign-in isn't available right now. Please use email and password.";
    case "otp_expired":
      return "That demo sign-in link expired. Please tap Try as doctor again.";
    default:
      return error.status === 429
        ? "Too many attempts from this network. Please wait a little, or use Try as patient."
        : "Something went wrong. Please try again.";
  }
}
