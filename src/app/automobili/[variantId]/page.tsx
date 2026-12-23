import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DemoBadge, PriceFreshness } from "@/components/Badges";
import { CarIllustration } from "@/components/CarIllustration";
import { CompareToggle } from "@/components/compare/CompareToggle";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { HelpfulButton } from "@/components/HelpfulButton";
import { OwnershipCalculator } from "@/components/OwnershipCalculator";
import { PriceTrendChart } from "@/components/PriceTrendChart";
import { RatingStars } from "@/components/RatingStars";
import { ReportReviewForm } from "@/components/ReportReviewForm";
import { ShareButton } from "@/components/ShareButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getCatalog } from "@/lib/cars";
import {
  ADS_FORMS,
  EQUIPMENT_FORMS,
  REVIEW_FORMS,
  formatConsumption,
  formatDate,
  formatDecimal,
  formatEur,
  formatKg,
  formatKm,
  plural,
  splitEquipment,
} from "@/lib/format";
import { RATING_KEYS, STYLES, type RatingKey, type Severity, type Style } from "@/lib/domain";
import {
  bodyLabel,
  fuelLabel,
  gearboxLabel,
  ratingLabels,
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
  type IssueSnapshot,
  type RankedCar,
  type ReviewSnapshot,
} from "@/lib/ranking";
import { SCORE_COMPONENTS, STYLE_WEIGHTS } from "@/lib/ranking-config";
import { parseStyle, parseYear } from "@/lib/search-filters";
import type { PriceSnapshot } from "@/lib/price-source";

type DetailSearchParams = {
  godiste?: string | string[];
  stil?: string | string[];
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function severityBadgeClass(severity: Severity): string {
  if (severity === "high") return "bg-[#fbe3d6] text-[#9a3412] ring-[#f2c3ad]";
  if (severity === "medium") return "bg-amber-soft text-ink ring-[#e6c88f]";
  return "bg-mint text-forest ring-[#b7d6c6]";
}

function reviewOverall(review: ReviewSnapshot): number {
  return RATING_KEYS.reduce((sum, key) => sum + review[key], 0) / RATING_KEYS.length;
}

function IssueSource({ issue }: { issue: IssueSnapshot }) {
  if (issue.isDemo) {
    return <span className="text-muted">DEMO izvor (nije stvarna referenca)</span>;
  }
  return (
    <a
      href={issue.sourceUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-moss underline decoration-moss/30 underline-offset-2 transition-colors hover:text-forest"
    >
      Izvor ↗
    </a>
  );
}

function PriceSource({ price }: { price: PriceSnapshot }) {
  if (price.isDemo) {
    return <span>DEMO cena</span>;
  }
  if (!price.sourceUrl) return null;
  return (
    <a
      href={price.sourceUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-moss underline decoration-moss/30 underline-offset-2 transition-colors hover:text-forest"
    >
      Izvor cene ↗
    </a>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ variantId: string }>;
}): Promise<Metadata> {
  const { variantId } = await params;
  const catalog = await getCatalog();
  const found = findVariantContext(catalog, variantId);
  if (!found) return { title: "Automobil nije pronađen" };
  return {
    title: `${found.car.make} ${found.car.model} ${found.variant.engine}`,
    description: `Specifikacije, cene po godištima, poznati kvarovi i osvrti vlasnika za ${found.car.make} ${found.car.model} ${found.variant.engine}.`,
  };
}

export default async function CarDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ variantId: string }>;
  searchParams: Promise<DetailSearchParams>;
}) {
  const [{ variantId }, rawSearch] = await Promise.all([params, searchParams]);
  const catalog = await getCatalog();
  const found = findVariantContext(catalog, variantId);
  if (!found) notFound();

  const { car, variant } = found;
  const style: Style = parseStyle(firstParam(rawSearch.stil));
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

  const isDemo =
    car.isDemo ||
    variant.isDemo ||
    variant.prices.some((price) => price.isDemo) ||
    variant.issues.some((issue) => issue.isDemo) ||
    variant.reviews.some((review) => review.isDemo);

  const ranked: RankedCar | null = chosenPrice
    ? (scoreSelection(
        catalog,
        [{ variantId: variant.id, modelYear: chosenPrice.modelYear }],
        style,
        now,
      )[0] ?? null)
    : null;

  const ownerRating = summarizeOwnerRatings(variant.reviews);
  const equipment = splitEquipment(variant.equipment);
  const issues = sortIssues(variant.issues);

  const detailHref = (year: number, styleCode: Style): string =>
    `/automobili/${variant.id}?godiste=${year}&stil=${styleCode}`;

  const reportHref = chosenPrice
    ? `/automobili/${variant.id}/izvestaj?godiste=${chosenPrice.modelYear}&stil=${style}`
    : `/automobili/${variant.id}/izvestaj?stil=${style}`;

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main id="sadrzaj" className="mx-auto max-w-6xl px-5 pt-6 sm:px-8">
        <nav aria-label="Putanja" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <Link href="/" className="transition-colors hover:text-ink">
            Početna
          </Link>
          <span aria-hidden>/</span>
          <Link href="/#rezultati" className="transition-colors hover:text-ink">
            Pretraga
          </Link>
          <span aria-hidden>/</span>
          <span className="text-ink">
            {car.make} {car.model}
          </span>
        </nav>

        <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="mb-4 aspect-[2/1] w-full max-w-md overflow-hidden rounded-[24px] border border-line bg-paper">
              <CarIllustration
                make={car.make}
                model={car.model}
                body={variant.body}
                className="block h-full w-full"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss">
                {car.generation} · Proizvodnja {car.productionFrom}–{car.productionTo}.
              </span>
              {isDemo ? <DemoBadge /> : null}
            </div>
            <h1 className="mt-2 font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-5xl">
              {car.make} {car.model}{" "}
              <span className="font-normal text-muted">{variant.engine}</span>
            </h1>
            <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-medium text-ink/80">
              <span className="rounded-full border border-line bg-surface px-3 py-1.5">
                {fuelLabel(variant.fuel)}
              </span>
              <span className="rounded-full border border-line bg-surface px-3 py-1.5">
                {variant.hp} ks
              </span>
              <span className="rounded-full border border-line bg-surface px-3 py-1.5">
                {gearboxLabel(variant.gearbox)}
              </span>
              <span className="rounded-full border border-line bg-surface px-3 py-1.5">
                {bodyLabel(variant.body)}
              </span>
              <span className="rounded-full border border-line bg-surface px-3 py-1.5">
                ★ {variant.safetyRating}/5 bezbednost
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link href={reportHref} className={secondaryButtonClass}>
                Štampaj izveštaj / PDF
              </Link>
              <Link href={`/automobili/${variant.id}/ispravka`} className={secondaryButtonClass}>
                Predloži ispravku podataka
              </Link>
              <ShareButton label="Podeli automobil" />
            </div>

            {pricesByYear.length > 0 ? (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Godište:
                </span>
                {pricesByYear.map((price) => {
                  const active = chosenPrice?.modelYear === price.modelYear;
                  return (
                    <Link
                      key={price.id}
                      href={detailHref(price.modelYear, style)}
                      aria-current={active ? "page" : undefined}
                      className={`inline-flex items-baseline gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                        active
                          ? "border-forest bg-forest font-semibold text-white"
                          : "border-line bg-surface text-muted hover:border-moss hover:text-ink"
                      }`}
                    >
                      <span className="font-semibold">{price.modelYear}.</span>
                      <span className={active ? "text-white/80" : ""}>
                        {formatEur(price.medianEur)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-col gap-3 rounded-[28px] border border-line bg-surface p-5 shadow-[0_20px_50px_-42px_rgba(19,37,30,0.55)] lg:min-w-[310px]">
            {chosenPrice ? (
              <>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Medijana cene za {chosenPrice.modelYear}. godište
                </p>
                <p className="font-display text-4xl font-bold leading-none tracking-tight text-ink">
                  {formatEur(chosenPrice.medianEur)}
                </p>
                <p className="text-xs leading-5 text-muted">
                  Raspon: {formatEur(chosenPrice.minEur)} – {formatEur(chosenPrice.maxEur)} ·{" "}
                  {plural(chosenPrice.adsCount, ADS_FORMS)}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
                  <span>Izvor: {chosenPrice.source}</span>
                  {chosenPrice.region ? <span>Region: {chosenPrice.region}</span> : null}
                  <PriceSource price={chosenPrice} />
                </div>
                <PriceFreshness date={chosenPrice.date} now={now} />
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <CompareToggle
                    variantId={variant.id}
                    modelYear={chosenPrice.modelYear}
                    label={`${car.make} ${car.model} ${variant.engine} (${chosenPrice.modelYear})`}
                  />
                  <Link
                    href={`/automobili/${variant.id}/osvrt`}
                    className={secondaryButtonClass}
                  >
                    Dodaj osvrt
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className="font-display text-xl font-bold text-ink">Još nema unete cene</p>
                <p className="text-sm leading-6 text-muted">
                  Ova varijanta trenutno nema nijedan cenovni snimak, pa ne može da učestvuje u
                  rangiranju dok administrator ne unese cenu.
                </p>
              </>
            )}
          </div>
        </div>

        {ranked ? (
          <section
            aria-label="Obrazloženje ocene"
            className="mt-8 rounded-[28px] border border-line bg-surface p-5 shadow-[0_20px_50px_-45px_rgba(19,37,30,0.5)] sm:p-6"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                  Zašto se kotira ovako
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
                  Ocena za stil: {styleLabels[style]}
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">
                  {styleDescriptions[style]}{" "}
                  {ranked.isOutdated
                    ? `Cena je stara ${ranked.priceAgeDays} dana i označena je kao zastarela.`
                    : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-baseline gap-2 self-start rounded-2xl bg-paper px-4 py-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Ukupna ocena
                </span>
                <span className="font-display text-4xl font-bold leading-none tracking-tight text-forest">
                  {formatDecimal(ranked.overallScore)}
                </span>
                <span className="text-xs text-muted">/100</span>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-muted">Pogledaj za drugi stil:</span>
              {STYLES.map((styleOption) => (
                <Link
                  key={styleOption}
                  href={detailHref(ranked.selectedYear, styleOption)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    styleOption === style
                      ? "border-forest bg-forest text-white"
                      : "border-line bg-surface text-muted hover:border-moss hover:text-ink"
                  }`}
                >
                  {styleLabels[styleOption]}
                </Link>
              ))}
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Ocena po kriterijumima
                </h3>
                <ul className="mt-3 space-y-3">
                  {SCORE_COMPONENTS.filter((component) => STYLE_WEIGHTS[style][component] > 0).map(
                    (component) => (
                      <li key={component}>
                        <div className="flex items-baseline justify-between gap-3 text-xs">
                          <span className="font-medium text-ink">
                            {scoreComponentLabels[component]}{" "}
                            <span className="font-normal text-muted">
                              ({STYLE_WEIGHTS[style][component]}%)
                            </span>
                          </span>
                          <span className="font-semibold tabular-nums text-ink">
                            {formatDecimal(ranked.componentScores[component])}
                            <span className="font-normal text-muted">/100</span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper">
                          <div
                            className="h-full rounded-full bg-forest"
                            style={{ width: `${Math.min(100, Math.max(0, ranked.componentScores[component]))}%` }}
                          />
                        </div>
                      </li>
                    ),
                  )}
                </ul>
                {STYLE_WEIGHTS[style].value > 0 ? (
                  <p className="mt-4 rounded-xl bg-paper/70 px-3 py-2.5 text-[11px] leading-5 text-muted">
                    Vrednost za novac se računa u odnosu na sve automobile u bazi: najbolji odnos
                    onoga što auto nudi i njegove cene nosi 100. Ista vrednost se prikazuje na listi,
                    u poređenju i ovde.
                  </p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <div>
                  <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
                    <span
                      aria-hidden
                      className="grid h-5 w-5 place-items-center rounded-full bg-mint text-xs font-bold"
                    >
                      +
                    </span>
                    Prednosti
                  </h3>
                  <ul className="mt-2.5 space-y-2">
                    {ranked.pros.map((pro, index) => (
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
                  <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9a3412]">
                    <span
                      aria-hidden
                      className="grid h-5 w-5 place-items-center rounded-full bg-[#fbe3d6] text-xs font-bold"
                    >
                      !
                    </span>
                    Mane
                  </h3>
                  <ul className="mt-2.5 space-y-2">
                    {ranked.cons.map((con, index) => (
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
            </div>
          </section>
        ) : (
          <div className="mt-8 rounded-2xl border border-line bg-surface px-5 py-4 text-sm leading-6 text-muted">
            Ocena se ne može izračunati jer varijanta nema unetu cenu. Specifikacije, kvarovi i
            osvrti su i dalje prikazani ispod.
          </div>
        )}

        <section className="mt-6 rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
            Troškovi posedovanja
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
            Koliko košta godišnje?
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-muted">
            Procenite godišnje troškove goriva, registracije, osiguranja, servisa i guma za svoju
            kilometražu. Unesite svoje cene — podaci se ne čuvaju i ne napuštaju vaš pregledač.
          </p>
          <div className="mt-5">
            <OwnershipCalculator
              consumptionL100km={variant.consumptionL100km}
              fuel={variant.fuel}
            />
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
              Specifikacije
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              Tehnički podaci
            </h2>
            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
              {[
                ["Motor", variant.engine],
                ["Gorivo", fuelLabel(variant.fuel)],
                ["Snaga", `${variant.hp} ks`],
                ["Menjač", gearboxLabel(variant.gearbox)],
                ["Karoserija", bodyLabel(variant.body)],
                ["Masa", formatKg(variant.weightKg)],
                ["0–100 km/h", `${formatDecimal(variant.zeroTo100Sec)} s`],
                ["Potrošnja", formatConsumption(variant.consumptionL100km, variant.fuel)],
                ["Bezbednost", `${variant.safetyRating}/5`],
                ["Proizvodnja", `${car.productionFrom}–${car.productionTo}.`],
                ["Odnos snaga/masa", `${Math.round((variant.hp / variant.weightKg) * 1000)} ks/t`],
                ["Oprema", plural(equipment.length, EQUIPMENT_FORMS)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                    {label}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold leading-5 text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line/70 pt-4 text-xs text-muted">
              {variant.isDemo ? (
                <span>Specifikacija je DEMO podatak — izmišljen primer.</span>
              ) : (
                <>
                  <span>
                    Podaci o varijanti su stvarni
                    {variant.sourceCheckedAt
                      ? ` · provereno ${formatDate(variant.sourceCheckedAt)}.`
                      : "."}
                  </span>
                  {variant.sourceUrl ? (
                    <a
                      href={variant.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-moss underline decoration-moss/30 underline-offset-2 hover:text-forest"
                    >
                      Izvor specifikacije ↗
                    </a>
                  ) : null}
                </>
              )}
              {!car.isDemo && car.sourceUrl ? (
                <a
                  href={car.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-moss underline decoration-moss/30 underline-offset-2 hover:text-forest"
                >
                  Izvor podataka o modelu ↗
                </a>
              ) : null}
              {!car.isDemo && car.sourceCheckedAt ? (
                <span>Model proveren {formatDate(car.sourceCheckedAt)}.</span>
              ) : null}
              <Link
                href={`/automobili/${variant.id}/ispravka`}
                className="font-semibold text-moss underline decoration-moss/30 underline-offset-2 hover:text-forest"
              >
                Predloži ispravku podataka →
              </Link>
            </div>
          </section>

          <section className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                  Oprema
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
                  Šta sve ide uz auto
                </h2>
              </div>
              <span className="shrink-0 rounded-full bg-mint px-2.5 py-1 text-[11px] font-semibold text-forest">
                {plural(equipment.length, EQUIPMENT_FORMS)}
              </span>
            </div>
            {equipment.length > 0 ? (
              <ul className="mt-5 grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
                {equipment.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm leading-5 text-ink/85">
                    <span aria-hidden className="mt-0.5 shrink-0 text-moss">
                      ✓
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted">Podaci o opremi nisu uneti.</p>
            )}
            <p className="mt-5 border-t border-line/70 pt-4 text-xs leading-5 text-muted">
              Lista opreme je deo specifikacije varijante.{" "}
              {variant.isDemo ? "DEMO oprema je izmišljen primer." : "Stvarni podaci nose izvor naveden uz specifikaciju."}
            </p>
          </section>
        </div>

        <section id="kvarovi" className="mt-6 scroll-mt-24 rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                Tipični kvarovi
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
                Poznati kvarovi
              </h2>
            </div>
            <p className="max-w-md text-xs leading-5 text-muted">
              Prikazani su kvarovi koji važe za ovu varijantu, kao i kvarovi karakteristični za celu
              generaciju. Procena popravke je informativna i izražena u evrima.
            </p>
          </div>

          {issues.length > 0 ? (
            <div className="mt-5 grid gap-3">
              {issues.map((issue) => (
                <article
                  key={issue.id}
                  className="rounded-2xl border border-line/80 bg-paper/45 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-[15px] font-semibold leading-snug text-ink">
                      {issue.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${severityBadgeClass(issue.severity)}`}
                      >
                        {severityLabel(issue.severity)} rizik
                      </span>
                      {issue.isDemo ? <DemoBadge /> : null}
                    </div>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-muted">{issue.description}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
                    <span>
                      Procena popravke:{" "}
                      <strong className="font-semibold text-ink">
                        do {formatEur(issue.estimatedRepairCostEur)}
                      </strong>
                    </span>
                    <span>
                      {issue.variantId ? "Važi za ovu varijantu" : "Važi za celu generaciju"}
                    </span>
                    {issue.mileageRange ? (
                      <span>Tipično: {issue.mileageRange}</span>
                    ) : null}
                    <IssueSource issue={issue} />
                    {!issue.isDemo && issue.sourceCheckedAt ? (
                      <span>Izvor proveren {formatDate(issue.sourceCheckedAt)}.</span>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl bg-paper/60 px-4 py-3 text-sm text-muted">
              U bazi nema evidentiranih poznatih kvarova za ovu varijantu.
            </p>
          )}
        </section>

        <section
          id="cene"
          className="mt-6 scroll-mt-24 rounded-[28px] border border-line bg-surface p-5 sm:p-6"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                Tržišne cene
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
                Cene po godištima
              </h2>
            </div>
            <p className="max-w-md text-xs leading-5 text-muted">
              Medijana je referentna cena za budžet. Ako postoji više snimaka za isto godište,
              prikazan je najnoviji. Cene starije od 30 dana nose oznaku „Zastarelo“.
            </p>
          </div>

          {pricesByYear.length > 0 ? (
            <>
              <div className="mt-5 rounded-2xl border border-line/80 bg-paper/45 p-4 sm:p-5">
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Kretanje medijane cene po godištima
                </p>
                <PriceTrendChart prices={pricesByYear} />
              </div>
              <ul className="mt-4 divide-y divide-line/70">
              {pricesByYear.map((price) => {
                const active = chosenPrice?.id === price.id;
                return (
                  <li
                    key={price.id}
                    className={`flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between ${
                      active ? "-mx-2 rounded-2xl bg-mint/30 px-3" : ""
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span className="font-display text-2xl font-bold leading-none text-ink">
                        {price.modelYear}.
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {formatEur(price.medianEur)}{" "}
                          <span className="font-normal text-muted">medijana</span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          Raspon {formatEur(price.minEur)} – {formatEur(price.maxEur)} ·{" "}
                          {plural(price.adsCount, ADS_FORMS)}
                        </p>
                      </div>
                    </div>

                    <div className="sm:text-right">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted sm:justify-end">
                        <span>
                          Izvor: {price.source}
                          {price.region ? ` · ${price.region}` : ""}
                        </span>
                        <PriceSource price={price} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted sm:justify-end">
                        {price.isDemo ? (
                          <span className="text-muted">DEMO datum (nije stvarna ponuda)</span>
                        ) : null}
                        <PriceFreshness date={price.date} now={now} />
                        {active ? (
                          <span className="text-[11px] font-semibold text-forest">Prikazano</span>
                        ) : (
                          <Link
                            href={detailHref(price.modelYear, style)}
                            className="font-semibold text-moss transition-colors hover:text-forest"
                          >
                            Prikaži ovo godište →
                          </Link>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
              </ul>
            </>
          ) : (
            <p className="mt-4 rounded-2xl bg-paper/60 px-4 py-3 text-sm text-muted">
              Još nema unetih cena za ovu varijantu.
            </p>
          )}
        </section>

        <section className="mt-6 grid gap-4 rounded-[28px] bg-forest p-5 text-white sm:p-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
              Izveštaj za obilazak
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-[28px]">
              Checklista i PDF za pregled polovnjaka
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">
              Pripremite spisak stvari za proveru — dokumentacija, probna vožnja, oprema i poznati
              kvarovi ove varijante — i odštampajte izveštaj ili ga sačuvajte kao PDF i nosite sa
              sobom na pregled automobila.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <Link
              href={reportHref}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-surface px-5 py-2.5 text-sm font-semibold text-forest transition-colors hover:bg-mint"
            >
              Otvori izveštaj i checklistu
              <span aria-hidden>→</span>
            </Link>
          </div>
        </section>

        <section
          id="osvrti"
          className="mt-6 scroll-mt-24 rounded-[28px] border border-line bg-surface p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                Iskustva vlasnika
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
                Osvrti vlasnika
              </h2>
            </div>
            <Link href={`/automobili/${variant.id}/osvrt`} className={primaryButtonClass}>
              Dodaj svoj osvrt
              <span aria-hidden>→</span>
            </Link>
          </div>

          <div className="mt-5 grid gap-5 rounded-2xl border border-line/80 bg-paper/45 p-4 sm:p-5 lg:grid-cols-[240px_1fr]">
            <div>
              <div className="flex items-center gap-3">
                <span className="font-display text-4xl font-bold leading-none text-ink">
                  {ownerRating.overallAverage !== null
                    ? `${formatDecimal(ownerRating.overallAverage)}/5`
                    : "—"}
                </span>
                <RatingStars value={ownerRating.overallAverage} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                {ownerRating.hasEnoughData ? (
                  <span>{plural(ownerRating.count, REVIEW_FORMS)}</span>
                ) : (
                  <>
                    <span className="inline-flex items-center rounded-full bg-amber-soft px-2 py-0.5 text-[11px] font-semibold text-ink ring-1 ring-[#e6c88f]">
                      Malo podataka
                    </span>
                    <span>
                      {plural(ownerRating.count, REVIEW_FORMS)} — ocena je manje pouzdana
                    </span>
                  </>
                )}
              </div>
              <p className="mt-2 text-[11px] leading-4 text-muted">
                Za rangiranje se koristi ponderisani prosek koji se uvlači ka neutralnoj 3,5/5 dok
                nema dovoljno osvrta.
              </p>
            </div>

            {ownerRating.averages ? (
              <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
                {RATING_KEYS.map((key: RatingKey) => (
                  <div key={key}>
                    <div className="flex items-baseline justify-between gap-3 text-xs">
                      <span className="text-muted">{ratingLabels[key]}</span>
                      <span className="font-semibold text-ink">
                        {formatDecimal(ownerRating.averages![key])}/5
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-moss"
                        style={{ width: `${(ownerRating.averages![key] / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="self-center text-sm leading-6 text-muted">
                Još nema odobrenih osvrta za ovu varijantu. Ako ste je vozili, podelite iskustvo —
                osvrt se objavljuje nakon moderacije.
              </p>
            )}
          </div>

          {variant.reviews.length > 0 ? (
            <div className="mt-5 space-y-3">
              {variant.reviews.map((review) => (
                <article key={review.id} className="rounded-2xl border border-line/80 bg-surface p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-ink">{review.author}</p>
                        {review.isDemo ? <DemoBadge /> : null}
                        {review.verifiedOwner ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-semibold text-forest ring-1 ring-[#b7d6c6]">
                            ✓ Verifikovan vlasnik
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {formatKm(review.mileage)} ·{" "}
                        {plural(review.monthsOwned, { one: "mesec", few: "meseca", many: "meseci" })} u
                        vlasništvu · {formatDate(review.createdAt)}
                      </p>
                    </div>
                    <RatingStars value={reviewOverall(review)} />
                  </div>
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-ink/85">
                    {review.text}
                  </p>
                  {review.photoPath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={review.photoPath}
                      alt={`Fotografija koju je poslao vlasnik uz osvrt (${review.author})`}
                      loading="lazy"
                      className="mt-3 max-h-80 w-full rounded-2xl border border-line object-cover sm:max-w-md"
                    />
                  ) : null}
                  {review.repairDescription || review.repairCostEur != null ? (
                    <div className="mt-4 rounded-2xl border border-line/80 bg-paper/50 px-4 py-3 text-xs leading-5 text-muted">
                      <span className="font-semibold text-ink">Iskustvo sa popravkom:</span>{" "}
                      {review.repairDescription ?? "Veći popravak je obavljen."}
                      {review.repairCostEur != null ? (
                        <>
                            {" "}
                          · Trošak:{" "}
                          <strong className="font-semibold text-ink">
                            {formatEur(review.repairCostEur)}
                          </strong>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-line/70 pt-3 text-xs sm:grid-cols-5">
                    {RATING_KEYS.map((key) => (
                      <div key={key}>
                        <dt className="text-muted">{ratingLabels[key]}</dt>
                        <dd className="mt-0.5 font-semibold text-ink">{review[key]}/5</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-4 flex flex-wrap items-start justify-between gap-3 border-t border-line/70 pt-3">
                    <HelpfulButton
                      reviewId={review.id}
                      initialCount={review.helpfulCount ?? 0}
                    />
                    <details className="w-full sm:w-auto">
                      <summary className="cursor-pointer text-xs font-semibold text-muted transition-colors hover:text-ember">
                        Prijavi osvrt
                      </summary>
                      <div className="sm:min-w-[320px]">
                        <ReportReviewForm reviewId={review.id} />
                      </div>
                    </details>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-line px-5 py-6 text-center">
              <p className="text-sm text-muted">
                Još nema odobrenih osvrta. Vaš osvrt može biti prvi — biće vidljiv svima nakon
                odobrenja administratora.
              </p>
              <Link
                href={`/automobili/${variant.id}/osvrt`}
                className={`${primaryButtonClass} mt-4`}
              >
                Napiši prvi osvrt
                <span aria-hidden>→</span>
              </Link>
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
