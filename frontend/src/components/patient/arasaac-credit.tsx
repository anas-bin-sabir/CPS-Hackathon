import { cn } from "@/lib/utils";

/**
 * Attribution required by the ARASAAC licence (CC BY-NC-SA). Patient screens pass a translated
 * `label`; the author, site and licence names stay as written.
 */
export function ArasaacCredit({ className, label = "Pictograms:" }: { className?: string; label?: string }) {
  return (
    <p className={cn("text-xs text-muted", className)}>
      {label}{" "}
      {/* One left-to-right run, so the names keep their order inside Urdu text. */}
      <bdi dir="ltr" lang="en">
        Sergio Palao,{" "}
        <a
          href="https://arasaac.org"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          ARASAAC (arasaac.org)
        </a>
        , CC BY-NC-SA
      </bdi>
    </p>
  );
}
