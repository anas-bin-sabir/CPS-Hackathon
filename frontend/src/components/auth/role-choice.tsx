"use client";

import { ArrowRight, HeartHandshake, Stethoscope, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { AuthHeading, authPrimaryButtonClass } from "@/components/auth/auth-shell";
import type { ChosenRole } from "@/hooks/use-auth-redirect";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ChosenRole; label: string; note: string; icon: LucideIcon }[] = [
  { value: "patient", label: "Patient", note: "Tell your doctor how you feel, your way.", icon: HeartHandshake },
  { value: "doctor", label: "Doctor", note: "Read patient summaries. An admin approves doctor accounts first.", icon: Stethoscope },
];

/**
 * First sign-in of an account that never picked a role (for example Google on the sign-in page).
 * Nothing changes until the user taps Continue.
 */
export function RoleChoice({ onChoose }: { onChoose: (role: ChosenRole) => void }) {
  const [role, setRole] = useState<ChosenRole>("patient");
  return (
    <div>
      <AuthHeading compact title="How will you use" bold="TACIT?" subtitle="Your account is ready. Choose your role to continue." />
      <fieldset className="mb-4">
        <legend className="sr-only">Account type</legend>
        <div className="grid gap-2.5">
          {OPTIONS.map(({ value, label, note, icon: Icon }) => (
            <label
              key={value}
              className={cn(
                "flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 border-line bg-surface p-3 transition",
                "has-[:checked]:border-primary-strong has-[:checked]:bg-tint",
                "has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
              )}
            >
              <input
                type="radio"
                name="role"
                value={value}
                checked={role === value}
                onChange={() => setRole(value)}
                className="sr-only"
              />
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint text-primary-strong">
                <Icon size={20} aria-hidden />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block font-semibold text-ink">{label}</span>
                <span className="block text-sm text-muted">{note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" onClick={() => onChoose(role)} className={authPrimaryButtonClass}>
        Continue <ArrowRight size={18} aria-hidden />
      </button>
    </div>
  );
}
