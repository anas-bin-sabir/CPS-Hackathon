"use client";

import { ArrowRight, CircleAlert, Stethoscope } from "lucide-react";
import { AuthBanner, AuthHeading, authPrimaryButtonClass } from "@/components/auth/auth-shell";

export function DoctorRequestSent({ error, onContinue }: { error: string | null; onContinue: () => void }) {
  return (
    <div aria-live="polite">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-tint text-primary-strong">
        <Stethoscope size={24} aria-hidden />
      </span>
      <AuthHeading
        title="Request"
        bold="sent."
        subtitle="An admin needs to approve your healthcare professional account. Until then, you can use TACIT as a patient."
      />
      {error && (
        <AuthBanner tone="warning" icon={<CircleAlert size={20} aria-hidden />}>
          {error}
        </AuthBanner>
      )}
      <button type="button" onClick={onContinue} className={authPrimaryButtonClass}>
        Continue <ArrowRight size={18} aria-hidden />
      </button>
    </div>
  );
}
