"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, CircleCheck, Loader2, Mail, Send, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Section, SectionHeader } from "@/components/landing/section";
import { cn } from "@/lib/utils";

// The landing page has no session, so this calls the public FastAPI route directly.
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const TOPICS = [
  { value: "general", label: "General question" },
  { value: "demo", label: "Book a demo" },
  { value: "feedback", label: "Feedback" },
  { value: "accessibility", label: "Accessibility" },
] as const;

const schema = z.object({
  name: z.string().trim().max(80, "Please use 80 characters or fewer."),
  email: z.string().trim().email("Please enter a valid email address.").max(200, "Please use a shorter email."),
  topic: z.enum(["general", "demo", "feedback", "accessibility"]),
  message: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters.")
    .max(2000, "Please use 2000 characters or fewer."),
  website: z.string(), // honeypot, must stay empty
});
type Values = z.infer<typeof schema>;

const inputClass =
  "w-full rounded-2xl border-2 border-line bg-surface px-4 text-base text-ink outline-none transition placeholder:text-muted/70 focus:border-primary-strong focus:ring-2 focus:ring-primary-strong/20 aria-[invalid=true]:border-warning";

export function ContactSection() {
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");
  const [errorText, setErrorText] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", topic: "general", message: "", website: "" },
  });
  const length = useWatch({ control, name: "message" })?.length ?? 0;

  async function onSubmit(values: Values) {
    setStatus("idle");
    try {
      const res = await fetch(`${API_URL}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, name: values.name || null, website: values.website || null }),
      });
      if (!res.ok) {
        setErrorText(
          res.status === 429
            ? "You've sent a few messages already. Please try again later."
            : "We couldn't send your message. Please try again.",
        );
        setStatus("error");
        return;
      }
      reset();
      setStatus("sent");
    } catch {
      setErrorText("We couldn't reach the server. Check your connection and try again.");
      setStatus("error");
    }
  }

  return (
    <Section id="contact" tone="plain" labelledBy="contact-heading">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[0.85fr_1.15fr] md:items-start">
        <div>
          <SectionHeader
            id="contact-heading"
            align="start"
            eyebrow="Contact"
            light="Let's"
            bold="talk."
            subtitle="Questions about TACIT, a demo for your clinic, or ideas to make it easier to use? Send us a note."
          />
          <div className="mx-6 mt-8 rounded-[2rem] bg-primary p-6 text-white shadow-[0_24px_48px_-20px_rgba(21,101,240,0.55)] [html[data-contrast=high]_&]:shadow-none [html[data-contrast=high]_&]:ring-2 [html[data-contrast=high]_&]:ring-ink">
            <p className="flex items-center gap-2 font-semibold">
              <ShieldCheck size={20} aria-hidden /> Please don&apos;t share health details
            </p>
            <p className="mt-2 text-white/90 [html[data-contrast=high]_&]:text-white">
              This form is for questions about the app. Don&apos;t include symptoms, patient names or any medical
              information. We only use your email to reply.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          noValidate
          aria-labelledby="contact-heading"
          className="relative mx-6 rounded-[2rem] bg-tint/50 p-6 ring-1 ring-line sm:p-8 md:mx-0 md:me-6 [html[data-contrast=high]_&]:bg-surface [html[data-contrast=high]_&]:ring-2 [html[data-contrast=high]_&]:ring-ink"
        >
          {status === "sent" && (
            <p
              role="status"
              className="mb-5 flex items-start gap-3 rounded-2xl border border-success/25 bg-success/10 px-4 py-3 font-medium text-success"
            >
              <CircleCheck size={20} className="mt-0.5 shrink-0" aria-hidden />
              Thanks, your message was sent. We&apos;ll reply by email.
            </p>
          )}
          {status === "error" && (
            <p
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-2xl border border-warning/25 bg-warning/10 px-4 py-3 font-medium text-warning"
            >
              <CircleAlert size={20} className="mt-0.5 shrink-0" aria-hidden /> {errorText}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="contact-name" label="Name" hint="Optional. A first name is fine." error={errors.name?.message}>
              <input
                id="contact-name"
                autoComplete="given-name"
                maxLength={80}
                aria-invalid={!!errors.name}
                aria-describedby="contact-name-hint contact-name-error"
                {...register("name")}
                className={cn(inputClass, "h-14")}
              />
            </Field>
            <Field id="contact-email" label="Email" required error={errors.email?.message}>
              <input
                id="contact-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                maxLength={200}
                aria-invalid={!!errors.email}
                aria-required
                aria-describedby="contact-email-error"
                {...register("email")}
                className={cn(inputClass, "h-14")}
              />
            </Field>
          </div>

          <fieldset className="mt-5">
            <legend className="mb-2 font-semibold text-ink">Topic</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TOPICS.map((t) => (
                <label
                  key={t.value}
                  className={cn(
                    "flex min-h-12 cursor-pointer items-center justify-center rounded-full border-2 border-line bg-surface px-3 text-center text-sm font-semibold text-ink transition",
                    "has-[:checked]:border-primary-strong has-[:checked]:bg-primary-strong has-[:checked]:text-white",
                    "has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                  )}
                >
                  <input type="radio" value={t.value} {...register("topic")} className="sr-only" />
                  {t.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-5">
            <Field id="contact-message" label="Message" required error={errors.message?.message}>
              <textarea
                id="contact-message"
                rows={5}
                maxLength={2000}
                dir="auto"
                aria-invalid={!!errors.message}
                aria-required
                aria-describedby="contact-message-count contact-message-error"
                {...register("message")}
                className={cn(inputClass, "py-3")}
              />
            </Field>
            <p id="contact-message-count" className="mt-1 text-end text-xs text-muted">
              {length} / 2000
            </p>
          </div>

          {/* Honeypot: off-screen and skipped by keyboard and screen readers; bots fill it in. */}
          <div aria-hidden className="absolute -start-[9999px] top-0 h-px w-px overflow-hidden">
            <label htmlFor="contact-website">Website</label>
            <input id="contact-website" tabIndex={-1} autoComplete="off" {...register("website")} />
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm text-muted">
              <Mail size={16} aria-hidden /> Used only to reply. No tracking.
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-primary-strong px-8 font-semibold text-white shadow-md shadow-primary-strong/20 transition hover:bg-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 size={18} className="animate-spin" aria-hidden />
              ) : (
                <Send size={18} aria-hidden />
              )}
              {isSubmitting ? "Sending…" : "Send message"}
            </button>
          </div>
        </form>
      </div>
    </Section>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold text-ink">
        {label}
        {required && <span className="ms-1 text-sm font-normal text-muted">(required)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="-mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
      {children}
      <p id={`${id}-error`} role="alert" className="text-sm font-medium text-warning empty:hidden">
        {error}
      </p>
    </div>
  );
}
