import { formatDate, formatEur } from "@/lib/format";
import type { PriceSnapshot } from "@/lib/price-source";

/** Accessible CSS bar chart of the median price per model year. */
export function PriceTrendChart({ prices }: { prices: PriceSnapshot[] }) {
  const rows = [...prices].sort((a, b) => a.modelYear - b.modelYear);
  if (rows.length === 0) return null;

  const medians = rows.map((row) => row.medianEur);
  const min = Math.min(...medians);
  const max = Math.max(...medians);
  const span = Math.max(1, max - min);

  return (
    <figure>
      <div
        role="img"
        aria-label={`Kretanje medijane cene po godištima: ${rows
          .map((row) => `${row.modelYear}. godište ${formatEur(row.medianEur)}`)
          .join(", ")}`}
        className="flex h-48 items-end gap-3 sm:gap-6"
      >
        {rows.map((price) => {
          const height = rows.length === 1 ? 100 : 32 + ((price.medianEur - min) / span) * 68;
          return (
            <div
              key={price.id}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
            >
              <span className="text-[11px] font-semibold text-ink sm:text-xs">
                {formatEur(price.medianEur)}
              </span>
              <div
                className="w-full max-w-16 rounded-t-xl bg-forest"
                style={{ height: `${height}%` }}
              />
              <span className="text-xs font-semibold text-muted">{price.modelYear}.</span>
            </div>
          );
        })}
      </div>
      <figcaption className="mt-3 text-xs leading-5 text-muted">
        Medijana cene po godištima (najnoviji snimak za svako godište).{" "}
        {rows.length > 1
          ? `Raspon medijana: ${formatEur(min)} – ${formatEur(max)}. `
          : ""}
        Poslednji snimak: {formatDate(rows[rows.length - 1]!.date)}.
      </figcaption>
    </figure>
  );
}
