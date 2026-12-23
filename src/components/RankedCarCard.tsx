import Link from "next/link";
import { primaryButtonClass } from "@/components/form/styles";
import { DemoBadge, OutdatedBadge } from "@/components/Badges";
import { CarIllustration } from "@/components/CarIllustration";
import { CompareToggle } from "@/components/compare/CompareToggle";
import { RatingStars } from "@/components/RatingStars";
import type { Style } from "@/lib/domain";
import {
  ADS_FORMS,
  REVIEW_FORMS,
  formatConsumption,
  formatDate,
  formatDecimal,
  formatEur,
  plural,
} from "@/lib/format";
import {
  bodyLabel,
  fuelLabel,
  gearboxLabel,
  scoreComponentLabels,
  severityLabel,
} from "@/lib/labels";
import type { RankedCar } from "@/lib/ranking";
import { SCORE_COMPONENTS, STYLE_WEIGHTS } from "@/lib/ranking-config";

export function ScoreChips({ result, style }: { result: RankedCar; style: Style }) {
  const active = SCORE_COMPONENTS.filter((component) => STYLE_WEIGHTS[style][component] > 0);
  return (
    <div className="flex flex-wrap gap-1.5">
      {active.map((component) => (
        <span
          key={component}
          title={`Udeo u oceni za ovaj stil: ${STYLE_WEIGHTS[style][component]}%`}
          className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[11px] text-muted ring-1 ring-line/80"
        >
          {scoreComponentLabels[component]}
          <span className="font-semibold text-ink">{Math.round(result.componentScores[component])}</span>
        </span>
      ))}
    </div>
  );
}

export function RankedCarCard({ result, style }: { result: RankedCar; style: Style }) {
  const { variant, car, ownerRating, chosenPrice } = result;
  const detailHref = `/automobili/${variant.id}?godiste=${result.selectedYear}&stil=${style}`;
  const compareLabel = `${car.make} ${car.model} ${variant.engine} (${result.selectedYear})`;

  return (
    <article className="overflow-hidden rounded-[28px] border border-line bg-surface shadow-[0_20px_50px_-42px_rgba(19,37,30,0.55)]">
      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
            <div className="relative shrink-0 overflow-hidden rounded-2xl border border-line bg-paper">
              <CarIllustration
                make={car.make}
                model={car.model}
                body={variant.body}
                className="block h-16 w-28 sm:h-[72px] sm:w-36"
              />
              <span className="absolute left-1.5 top-1.5 inline-flex flex-col items-center justify-center rounded-xl bg-forest/95 px-2 py-1 text-white shadow-sm">
                <span className="text-[7px] font-semibold uppercase leading-none tracking-[0.1em] text-white/65">
                  Mesto
                </span>
                <span className="mt-0.5 font-display text-base font-bold leading-none">
                  #{result.rank}
                </span>
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-moss">
                  {result.selectedYear}. · {fuelLabel(variant.fuel)} · {variant.hp} ks
                </p>
                {result.isDemo ? <DemoBadge /> : null}
              </div>
              <h3 className="mt-1.5 font-display text-2xl font-bold leading-tight tracking-tight text-ink sm:text-[27px]">
                {car.make} {car.model}{" "}
                <span className="font-normal text-muted">{variant.engine}</span>
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-muted">
                {car.generation} · {gearboxLabel(variant.gearbox)} · {bodyLabel(variant.body)} ·{" "}
                {formatConsumption(variant.consumptionL100km, variant.fuel)}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-1.5 rounded-2xl bg-paper/70 p-4 lg:min-w-[245px] lg:items-end lg:text-right">
            <span className="font-display text-3xl font-bold leading-none tracking-tight text-ink">
              {formatEur(chosenPrice.medianEur)}
            </span>
            <p className="text-xs leading-5 text-muted">
              medijana za {result.selectedYear}. · {plural(chosenPrice.adsCount, ADS_FORMS)}
            </p>
            <p className="text-xs leading-5 text-muted">
              Raspon: {formatEur(chosenPrice.minEur)} – {formatEur(chosenPrice.maxEur)}
            </p>
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted lg:justify-end">
              <span>Datum cene: {formatDate(chosenPrice.date)}</span>
              {result.isOutdated ? <OutdatedBadge ageDays={result.priceAgeDays} /> : null}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-line/70 pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-baseline gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              Ukupna ocena
            </span>
            <span className="font-display text-[32px] font-bold leading-none tracking-tight text-forest">
              {formatDecimal(result.overallScore)}
            </span>
            <span className="text-xs text-muted">/100</span>
          </div>
          <ScoreChips result={result} style={style} />
        </div>
      </div>

      <div className="border-t border-line/80 bg-paper/45 px-5 py-5 sm:px-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <h4 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
              <span
                aria-hidden
                className="grid h-5 w-5 place-items-center rounded-full bg-mint text-xs font-bold"
              >
                +
              </span>
              Zašto se ističe
            </h4>
            <ul className="mt-2.5 space-y-2">
              {result.pros.map((pro, index) => (
                <li
                  key={`${index}-${pro}`}
                  className="flex gap-2 text-[13px] leading-5 text-ink/85"
                >
                  <span aria-hidden className="mt-0.5 shrink-0 text-moss">
                    ✓
                  </span>
                  <span>{pro}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9a3412]">
              <span
                aria-hidden
                className="grid h-5 w-5 place-items-center rounded-full bg-[#fbe3d6] text-xs font-bold"
              >
                !
              </span>
              Na šta obratiti pažnju
            </h4>
            <ul className="mt-2.5 space-y-2">
              {result.cons.map((con, index) => (
                <li
                  key={`${index}-${con}`}
                  className="flex gap-2 text-[13px] leading-5 text-ink/85"
                >
                  <span aria-hidden className="mt-0.5 shrink-0 text-ember">
                    –
                  </span>
                  <span>{con}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-line/80 bg-surface px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
            Tipični kvarovi <span className="font-normal normal-case tracking-normal">(za ovu varijantu)</span>
          </p>
          {result.typicalIssues.length > 0 ? (
            <ul className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:gap-x-5">
              {result.typicalIssues.map((issue) => (
                <li
                  key={issue.id}
                  className="flex flex-wrap items-center gap-x-1.5 text-[13px] leading-5 text-ink/85"
                >
                  <span className="font-medium">{issue.title}</span>
                  <span className="text-muted">
                    · {severityLabel(issue.severity)} rizik · do {formatEur(issue.estimatedRepairCostEur)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-[13px] leading-5 text-muted">
              Nema evidentiranih poznatih kvarova za ovu varijantu.
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
            <RatingStars value={ownerRating.overallAverage} />
            {ownerRating.hasEnoughData && ownerRating.overallAverage !== null ? (
              <span className="text-muted">
                <span className="font-semibold text-ink">
                  {formatDecimal(ownerRating.overallAverage)}/5
                </span>{" "}
                · {plural(ownerRating.count, REVIEW_FORMS)}
              </span>
            ) : (
              <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2 py-0.5 font-semibold text-ink ring-1 ring-[#e6c88f]">
                  Malo podataka
                </span>
                <span>
                  ({plural(ownerRating.count, REVIEW_FORMS)}
                  {ownerRating.overallAverage !== null
                    ? `, prosek ${formatDecimal(ownerRating.overallAverage)}/5`
                    : ""}
                  )
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CompareToggle
              variantId={variant.id}
              modelYear={result.selectedYear}
              label={compareLabel}
            />
            <Link href={detailHref} className={primaryButtonClass}>
              Detalji i osvrti
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
