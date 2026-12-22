import { CircleCheck, MessageSquareText, Mic, Shapes, Stethoscope, Type } from "lucide-react";
import { AsideCallout } from "@/components/auth/auth-shell";

/**
 * Drawn in code instead of an image: a small "summary" card in the style of the reference's
 * blue card with translucent tiles. Decorative only (the aside is aria-hidden).
 */
function SummaryPreview() {
  const tiles = [
    { icon: Mic, label: "Spoken", value: "Chest pain" },
    { icon: Shapes, label: "Pictogram", value: "7 / 10" },
    { icon: Type, label: "Typed", value: "Since yesterday" },
    { icon: CircleCheck, label: "Patient", value: "Confirmed" },
  ];
  return (
    <div className="relative z-10 mx-auto w-full max-w-sm rounded-[1.75rem] bg-white/10 p-4 ring-1 ring-white/25 backdrop-blur-md">
      <div className="mb-3 flex items-center justify-between">
        <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-sm font-semibold text-ink">
          <MessageSquareText size={16} className="text-primary-strong" /> Summary
        </span>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-primary-strong">
          <Stethoscope size={18} />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {tiles.map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-2xl bg-white/15 p-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-primary-strong">
              <Icon size={16} />
            </span>
            <p className="mt-3 text-xs text-white/75">{label}</p>
            <p className="font-semibold">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ModesPreview() {
  const modes = [
    { icon: Mic, label: "Speak" },
    { icon: Type, label: "Type" },
    { icon: Shapes, label: "Pictures" },
  ];
  return (
    <div className="relative z-10 mx-auto flex w-full max-w-sm items-end justify-center gap-3">
      {modes.map(({ icon: Icon, label }, i) => (
        <div
          key={label}
          className={
            i === 1
              ? "flex h-32 w-26 flex-col items-center justify-center gap-3 rounded-[1.75rem] bg-white text-primary-strong shadow-lg"
              : "flex h-26 w-22 flex-col items-center justify-center gap-2.5 rounded-[1.5rem] bg-white/15 ring-1 ring-white/25 backdrop-blur-md"
          }
        >
          <span
            className={
              i === 1
                ? "flex h-14 w-14 items-center justify-center rounded-full bg-primary-strong text-white"
                : "flex h-11 w-11 items-center justify-center rounded-full bg-white text-primary-strong"
            }
          >
            <Icon size={i === 1 ? 24 : 20} />
          </span>
          <span className="text-sm font-semibold">{label}</span>
        </div>
      ))}
    </div>
  );
}

function Tagline() {
  return <p className="relative z-10 text-sm font-semibold uppercase tracking-wider text-white/80">TACIT</p>;
}

export function SignInAside() {
  return (
    <>
      <Tagline />
      <SummaryPreview />
      <div className="relative z-10 space-y-3">
        <AsideCallout>Say it your way: speak, type or tap pictures, in your own language.</AsideCallout>
        <AsideCallout strong>Nothing reaches your doctor until you check it and say it&apos;s right.</AsideCallout>
      </div>
    </>
  );
}

export function SignUpAside() {
  return (
    <>
      <Tagline />
      <ModesPreview />
      <div className="relative z-10 space-y-3">
        <AsideCallout>Every item in your summary links back to your own words or pictures.</AsideCallout>
        <AsideCallout strong>No real name needed. Pick a nickname, and keep this demo to made-up details.</AsideCallout>
      </div>
    </>
  );
}

export function OnboardingAside() {
  return (
    <>
      <Tagline />
      <ModesPreview />
      <div className="relative z-10 space-y-3">
        <AsideCallout>Text size and contrast change as you pick them, so you can see what suits you.</AsideCallout>
        <AsideCallout strong>You can change any of this later.</AsideCallout>
      </div>
    </>
  );
}
