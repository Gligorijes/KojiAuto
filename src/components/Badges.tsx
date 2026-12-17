import { formatDate } from "@/lib/format";
import { isPriceOutdated, priceAgeInDays } from "@/lib/ranking";

export function DemoBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink ring-1 ring-[#e6c88f] ${className}`}
      title="DEMO podatak — izmišljen primer za razvoj aplikacije"
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ember" />
      DEMO
    </span>
  );
}

export function OutdatedBadge({ ageDays }: { ageDays?: number }) {
  const title =
    ageDays !== undefined
      ? `Cena je stara ${ageDays} dana (više od 30 dana) i može biti zastarela.`
      : "Cena je starija od 30 dana i može biti zastarela.";
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 rounded-full bg-[#fbe3d6] px-2 py-0.5 text-[11px] font-semibold text-[#9a3412] ring-1 ring-[#f2c3ad]"
    >
      <span aria-hidden>!</span>
      Zastarelo
    </span>
  );
}

/** Date of a price snapshot plus an outdated badge when it is older than 30 days. */
export function PriceFreshness({
  date,
  now = new Date(),
  className = "",
  prefix = "Datum cene:",
}: {
  date: Date;
  now?: Date;
  className?: string;
  prefix?: string;
}) {
  const outdated = isPriceOutdated(date, now);
  const ageDays = priceAgeInDays(date, now);
  return (
    <span
      className={`inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted ${className}`}
    >
      <span>
        {prefix} {formatDate(date)}
      </span>
      {outdated ? <OutdatedBadge ageDays={ageDays} /> : null}
    </span>
  );
}
