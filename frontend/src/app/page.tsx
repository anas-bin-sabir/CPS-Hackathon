import { Mic, Type, Shapes, ShieldCheck, Stethoscope, ArrowRight } from "lucide-react";
import { HowItWorks } from "@/components/landing/how-it-works";
import { ToolsCarousel } from "@/components/landing/tools-carousel";

const inputs = [
  { icon: Mic, label: "Speech", note: "Speak and review the transcript" },
  { icon: Type, label: "Text", note: "Type in your own words" },
  { icon: Shapes, label: "Pictograms", note: "Point to what you feel" },
];

const summary = [
  { label: "Symptom", value: "Headache" },
  { label: "Severity", value: "7 / 10" },
  { label: "Duration", value: "2 days" },
  { label: "Location", value: "Forehead" },
];

export default function Home() {
  return (
    <main className="flex w-full flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10">
        <header className="flex items-center justify-between">
          <span className="text-xl font-semibold tracking-tight text-ink">TACIT</span>
          <a
            href="/login"
            className="inline-flex h-12 items-center rounded-full bg-surface px-5 text-sm font-medium text-ink shadow-sm transition hover:bg-tint"
          >
            Log in
          </a>
        </header>

        <section className="flex flex-col gap-4">
          <h1 className="text-5xl font-light leading-tight tracking-tight text-ink sm:text-6xl">
            Say it your way.
            <br />
            <span className="font-bold">Be understood.</span>
          </h1>
          <p className="max-w-xl text-lg text-muted">
            TACIT turns speech, text and pictograms into a clear symptom summary. You review and confirm it before your
            doctor sees it.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href="/register"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-primary-strong px-7 font-medium text-white transition hover:bg-primary"
            >
              Start as patient <ArrowRight size={18} />
            </a>
            <a
              href="/dashboard"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-surface px-7 font-medium text-ink transition hover:bg-tint"
            >
              <Stethoscope size={18} /> Doctor dashboard
            </a>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {inputs.map(({ icon: Icon, label, note }) => (
            <div key={label} className="rounded-[2rem] bg-surface p-6 shadow-sm">
              <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-tint text-primary-strong">
                <Icon size={22} />
              </span>
              <h2 className="text-lg font-semibold text-ink">{label}</h2>
              <p className="text-sm text-muted">{note}</p>
            </div>
          ))}
        </section>

        <section className="rounded-[2rem] bg-primary p-6 text-white shadow-lg">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-semibold">Your summary</h2>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-medium text-ink">
              <ShieldCheck size={16} className="text-primary" /> Confirm before sharing
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {summary.map(({ label, value }) => (
              <div key={label} className="rounded-3xl bg-white/15 p-4">
                <p className="text-xs text-white/70">{label}</p>
                <p className="mt-6 text-lg font-medium">{value}</p>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="mt-5 h-12 w-full rounded-full bg-primary-strong font-medium text-white ring-1 ring-white/30 transition hover:bg-white hover:text-primary-strong"
          >
            Confirm and share
          </button>
        </section>
      </div>

      <HowItWorks />
      <ToolsCarousel />
    </main>
  );
}
