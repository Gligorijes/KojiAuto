import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DemoBadge, PriceFreshness } from "@/components/Badges";
import { CarIllustration } from "@/components/CarIllustration";
import { secondaryButtonClass } from "@/components/form/styles";
import { PrintButton } from "@/components/PrintButton";
import { SiteHeader } from "@/components/SiteHeader";
import { getCatalog } from "@/lib/cars";
import { buildBuyerChecklist } from "@/lib/checklist";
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
  styleDescriptions,
  styleLabels,
} from "@/lib/labels";
import {
  findVariantContext,
  latestPriceByYear,
  scoreSelection,
  sortIssues,
  summarizeOwnerRatings,
} from "@/lib/ranking";
import { SCORE_COMPONENTS, STYLE_WEIGHTS } from "@/lib/ranking-config";
import { parseStyle, parseYear } from "@/lib/search-filters";

export const metadata: Metadata = {
  title: "Izveštaj za pregled polovnjaka",
  robots: { index: false },
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function InspectionReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ variantId: string }>;
  searchParams: Promise<{ godiste?: string | string[]; stil?: string | string[] }>;
}) {
  const [{ variantId }, rawSearch] = await Promise.all([params, searchParams]);
  const catalog = await getCatalog();
  const found = findVariantContext(catalog, variantId);
  if (!found) notFound();

  const { car, variant } = found;
  const style = parseStyle(firstParam(rawSearch.stil));
  const requestedYear = parseYear(firstParam(rawSearch.godiste));
  const now = new Date();

  const pricesByYear = [...latestPriceByYear(variant.prices).values()].sort(
    (a, b) => b.modelYear - a.modelYear,
  );
  const chosenPrice =
    (requestedYear !== undefined
      ? pricesByYear.find((price) => price.modelYear === requestedYear)
      : undefined) ??
    pricesByYear[0] ??
    null;

  const ranked = chosenPrice
    ? (scoreSelection(
        catalog,
        [{ variantId: variant.id, modelYear: chosenPrice.modelYear }],
        style,
        now,
      )[0] ?? null)
    : null;
  const ownerRating = summarizeOwnerRatings(variant.reviews);
  const issues = sortIssues(variant.issues);
  const checklist = buildBuyerChecklist(car, variant);
  const isDemo =
    car.isDemo ||
    variant.isDemo ||
    variant.prices.some((price) => price.isDemo) ||
    variant.issues.some((issue) => issue.isDemo) ||
    variant.reviews.some((review) => review.isDemo);

  return (
    <div className="min-h-screen bg-paper print:bg-white">
      <div className="print:hidden">
        <SiteHeader />
      </div>

      <main id="sadrzaj" className="mx-auto max-w-4xl px-5 py-6 sm:px-8 print:max-w-none print:px-0 print:py-0">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link href={`/automobili/${variant.id}${chosenPrice ? `?godiste=${chosenPrice.modelYear}&stil=${style}` : ""}`} className={secondaryButtonClass}>
            ← Nazad na automobil
          </Link>
          <PrintButton />
        </div>

        <article className="rounded-[28px] border border-line bg-surface p-6 shadow-[0_20px_50px_-45px_rgba(19,37,30,0.5)] sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
          <header className="border-b border-line/80 pb-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                    KojiAuto · Izveštaj za pregled polovnjaka
                  </p>
                  {isDemo ? <DemoBadge /> : null}
                </div>
                <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">
                  {car.make} {car.model}{" "}
                  <span className="font-normal text-muted">{variant.engine}</span>
                </h1>
                <p className="mt-2 text-sm leading-6 text-muted">
                  {car.generation} · Proizvodnja {car.productionFrom}–{car.productionTo}. ·{" "}
                  {fuelLabel(variant.fuel)} · {variant.hp} ks · {gearboxLabel(variant.gearbox)} ·{" "}
                  {bodyLabel(variant.body)} · {formatConsumption(variant.consumptionL100km, variant.fuel)} · ★{" "}
                  {variant.safetyRating}/5
                </p>
                <p className="mt-1 text-xs text-muted">
                  Izveštaj sačinjen {formatDate(now)}.{" "}
                  {isDemo
                    ? "Svi podaci u ovom izveštaju su DEMO (izmišljeni primeri) — ne koristite ih kao stvarne informacije pri kupovini."
                    : "Podaci su informativni; pre kupovine obavezno proverite vozilo uživo i dokumentaciju."}
                </p>
              </div>
              <div className="aspect-[2/1] w-40 shrink-0 overflow-hidden rounded-2xl border border-line bg-paper print:w-48">
                <CarIllustration
                  make={car.make}
                  model={car.model}
                  body={variant.body}
                  className="block h-full w-full"
                />
              </div>
            </div>
          </header>

          <section className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-paper/70 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Cena
              </p>
              {chosenPrice ? (
                <>
                  <p className="mt-1 font-display text-2xl font-bold text-ink">
                    {formatEur(chosenPrice.medianEur)}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    Medijana za {chosenPrice.modelYear}. · raspon{" "}
                    {formatEur(chosenPrice.minEur)}–{formatEur(chosenPrice.maxEur)} ·{" "}
                    {plural(chosenPrice.adsCount, ADS_FORMS)}
                  </p>
                  <PriceFreshness date={chosenPrice.date} now={now} className="mt-1" />
                </>
              ) : (
                <p className="mt-1 text-sm text-muted">Nema unete cene.</p>
              )}
            </div>
            <div className="rounded-2xl bg-paper/70 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Ocena za stil „{styleLabels[style]}“
              </p>
              {ranked ? (
                <>
                  <p className="mt-1 font-display text-2xl font-bold text-forest">
                    {formatDecimal(ranked.overallScore)}
                    <span className="text-xs font-normal text-muted">/100</span>
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">{styleDescriptions[style]}</p>
                </>
              ) : (
                <p className="mt-1 text-sm text-muted">Nije rangiran bez cene.</p>
              )}
            </div>
            <div className="rounded-2xl bg-paper/70 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Osvrti vlasnika
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-ink">
                {ownerRating.overallAverage !== null
                  ? `${formatDecimal(ownerRating.overallAverage)}/5`
                  : "—"}
              </p>
              <p className="mt-1 text-xs leading-5 text-muted">
                {ownerRating.hasEnoughData
                  ? plural(ownerRating.count, REVIEW_FORMS)
                  : `Malo podataka (${plural(ownerRating.count, REVIEW_FORMS)})`}
              </p>
            </div>
          </section>

          {ranked ? (
            <section className="mt-6 break-inside-avoid">
              <h2 className="font-display text-xl font-bold tracking-tight text-ink">
                Ocena po kriterijumima i obrazloženje
              </h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {SCORE_COMPONENTS.filter((component) => STYLE_WEIGHTS[style][component] > 0).map(
                  (component) => (
                    <div
                      key={component}
                      className="flex items-center justify-between gap-3 rounded-xl bg-paper/60 px-3 py-2 text-xs"
                    >
                      <span className="text-muted">
                        {scoreComponentLabels[component]} ({STYLE_WEIGHTS[style][component]}%)
                      </span>
                      <span className="font-semibold tabular-nums text-ink">
                        {formatDecimal(ranked.componentScores[component])}/100
                      </span>
                    </div>
                  ),
                )}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-forest">
                    Prednosti
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-[13px] leading-5 text-ink/85">
                    {ranked.pros.map((pro, index) => (
                      <li key={`${index}-${pro}`}>✓ {pro}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9a3412]">
                    Mane
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-[13px] leading-5 text-ink/85">
                    {ranked.cons.map((con, index) => (
                      <li key={`${index}-${con}`}>– {con}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          ) : null}

          <section className="mt-6">
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">
              Poznati kvarovi ({issues.length})
            </h2>
            {issues.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {issues.map((issue) => (
                  <li key={issue.id} className="break-inside-avoid rounded-xl border border-line/80 p-3 text-[13px] leading-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{issue.title}</span>
                      <span className="text-xs text-muted">
                        {severityLabel(issue.severity)} rizik · do{" "}
                        {formatEur(issue.estimatedRepairCostEur)}
                        {issue.mileageRange ? ` · tipično ${issue.mileageRange}` : ""}
                      </span>
                    </div>
                    <p className="mt-1 text-muted">{issue.description}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">Nema evidentiranih poznatih kvarova.</p>
            )}
          </section>

          <section className="mt-6">
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">
              Checklista za obilazak i pregled
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Označite svaku stavku kada je proverite. Checklista je opšta pomoć i ne zamenjuje
              pregled kod kvalifikovanog mehaničara.
            </p>
            <div className="mt-4 space-y-5">
              {checklist.map((section) => (
                <div key={section.title} className="break-inside-avoid">
                  <h3 className="text-sm font-semibold text-ink">{section.title}</h3>
                  <ul className="mt-2 space-y-2">
                    {section.items.map((item, index) => (
                      <li key={`${index}-${item}`} className="flex gap-2.5 text-[13px] leading-5 text-ink/85">
                        <span
                          aria-hidden
                          className="mt-0.5 inline-block h-3.5 w-3.5 shrink-0 rounded border border-ink/40"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <footer className="mt-8 border-t border-line/80 pt-4 text-[11px] leading-5 text-muted">
            KojiAuto — vodič za polovne automobile u Srbiji. Procene troškova i ocene su informativne
            i zavise od unetih podataka i izvora. Pre kupovine proverite vozilo, dokumentaciju i
            istoriju održavanja kod ovlašćenog servisera.
          </footer>
        </article>
      </main>
    </div>
  );
}
