"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type InputHTMLAttributes } from "react";
import { authCompactControl, authInputClass } from "@/components/auth/auth-shell";
import { cn } from "@/lib/utils";

export function PasswordInput({
  compact = false,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className"> & { compact?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? "text" : "password"} className={cn(authInputClass, "pe-14", compact && authCompactControl)} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        className="absolute end-0.5 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:text-ink"
      >
        {show ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
      </button>
    </div>
  );
}
