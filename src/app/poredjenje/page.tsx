import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { DemoBadge, PriceFreshness } from "@/components/Badges";
import { CarIllustration } from "@/components/CarIllustration";
import { CompareEmptyRedirect } from "@/components/compare/CompareEmptyRedirect";
import { CompareRemoveButton } from "@/components/compare/CompareRemoveButton";
import { ScoreChips } from "@/components/RankedCarCard";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { ShareButton } from "@/components/ShareButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getCatalog } from "@/lib/cars";
import { STYLES, type Style } from "@/lib/domain";
import {
  ADS_FORMS,
  EQUIPMENT_FORMS,
  REVIEW_FORMS,
  formatConsumption,
  formatDecimal,
  formatEur,
  formatKg,
  plural,
  splitEquipment,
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
import type { PriceSnapshot } from "@/lib/price-source";
import {
  findVariantContext,
  latestPriceByYear,
  scoreSelection,
  sortIssues,
  type RankedCar,
  type SelectionItem,
} from "@/lib/ranking";
import { SCORE_COMPONENTS, STYLE_WEIGHTS } from "@/lib/ranking-config";
import { parseStyle, parseYear } from "@/lib/search-filters";
import type { CompareItem } from "@/lib/compare-storage";

export const metadata: Metadata = {
  title: "Poređenje automobila",
};

type CompareSearchParams = {
  auta?: string | string[];
  stil?: string | string[];
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseCompareParam(value: string | undefined): SelectionItem[] {
  if (!value) return [];
  const items: SelectionItem[] = [];
  const seen = new Set<string>();

  for (const part of value.split(",")) {
    const [variantId, yearText] = part.split(":");
    if (!variantId || !yearText) continue;
    const modelYear = parseYear(yearText);
    if (modelYear === undefined) continue;
    const key = `${variantId}:${modelYear}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ variantId, modelYear });
    if (items.length >= 3) break;
  }

  return items;
}

function PriceSourceCell({ price }: { price: PriceSnapshot }) {
  return (
    <span className="inline-flex flex-col gap-1">
      <span>
        {price.source}
        {price.region ? ` · ${price.region}` : ""}
      </span>
      {price.isDemo ? (
        <span className="text-xs text-muted">DEMO cena (nije stvarna ponuda)</span>
      ) : price.sourceUrl ? (
        <a
          href={price.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-moss underline decoration-moss/30 underline-offset-2 hover:text-forest"
        >
          Izvor cene ↗
        </a>
      ) : null}
    </span>
  );
}

type CompareEntry = {
  item: CompareItem;
  car: NonNullable<ReturnType<typeof findVariantContext>>["car"];
  variant: NonNullable<ReturnType<typeof findVariantContext>>["variant"];
  price: PriceSnapshot;
  ranked: RankedCar;
};

type CompareRow = {
  label: string;
  render: (entry: CompareEntry) => ReactNode;
};

type CompareGroup = {
  title: string;
  rows: CompareRow[];
};

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<CompareSearchParams>;
}) {
  const rawSearch = await searchParams;
  const style: Style = parseStyle(firstParam(rawSearch.stil));
  const requested = parseCompareParam(firstParam(rawSearch.auta));
  const catalog = await getCatalog();
  const now = new Date();

  // Keep only selections that exist and have a price snapshot for the requested model year.
  const validSelection: SelectionItem[] = [];
  for (const item of requested) {
    const found = findVariantContext(catalog, item.variantId);
    if (!found) continue;
    if (!latestPriceByYear(found.variant.prices).has(item.modelYear)) continue;
    validSelection.push(item);
  }

  if (validSelection.length < 2) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <CompareEmptyRedirect />
        <main id="sadrzaj" className="mx-auto max-w-3xl px-5 pt-12 sm:px-8">
          <div className="rounded-[28px] border border-line bg-surface p-6 text-center sm:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
              Poređenje automobila
            </p>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Izaberite 2 ili 3 automobila za poređenje
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted">
              Na listi rezultata kliknite na „Dodaj u poređenje“ na automobilima koje želite da
              uporedite. Kada izaberete dva ili tri, u traci na dnu ekrana pojaviće se dugme
              „Uporedi“.
            </p>
            <div className="mx-auto mt-6 grid max-w-xl gap-2 text-left text-sm text-muted sm:grid-cols-2">
              <div className="rounded-2xl bg-paper px-4 py-3">
                <span className="font-semibold text-ink">1.</span> Označite 2–3 automobila na listi.
              </div>
              <div className="rounded-2xl bg-paper px-4 py-3">
                <span className="font-semibold text-ink">2.</span> Kliknite „Uporedi“ u traci ispod.
              </div>
            </div>
            <Link href="/#rezultati" className={`${primaryButtonClass} mt-6`}>
              Na listu automobila
              <span aria-hidden>→</span>
            </Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const rankedResults = scoreSelection(catalog, validSelection, style, now);
  const rankedByKey = new Map(
    rankedResults.map((result) => [`${result.variant.id}:${result.selectedYear}`, result]),
  );

  const entries: CompareEntry[] = [];
  for (const item of validSelection) {
    const found = findVariantContext(catalog, item.variantId);
    if (!found) continue;
    const price = latestPriceByYear(found.variant.prices).get(item.modelYear);
    const ranked = rankedByKey.get(`${item.variantId}:${item.modelYear}`);
    if (!price || !ranked) continue;
    entries.push({
      item: {
        variantId: item.variantId,
        modelYear: item.modelYear,
        label: `${found.car.make} ${found.car.model} ${found.variant.engine} (${item.modelYear})`,
      },
      car: found.car,
      variant: found.variant,
      price,
      ranked,
    });
  }

  if (entries.length < 2) {
    // Same empty state as above, in case the database changed between steps.
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <CompareEmptyRedirect />
        <main id="sadrzaj" className="mx-auto max-w-3xl px-5 pt-12 sm:px-8">
          <div className="rounded-[28px] border border-line bg-surface p-6 text-center sm:p-10">
            <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
              Izaberite 2 ili 3 automobila za poređenje
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted">
              Izbor više nije dostupan u bazi. Vratite se na listu i ponovo izaberite automobile.
            </p>
            <Link href="/#rezultati" className={`${primaryButtonClass} mt-6`}>
              Na listu automobila
            </Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const auta = entries.map((entry) => `${entry.item.variantId}:${entry.item.modelYear}`).join(",");
  const activeComponents = SCORE_COMPONENTS.filter(
    (component) => STYLE_WEIGHTS[style][component] > 0,
  );
  const bestScore = Math.max(...entries.map((entry) => entry.ranked.overallScore));

  const groups: CompareGroup[] = [
    {
      title: "Cena i godište",
      rows: [
        {
          label: "Godište",
          render: (entry) => (
            <span className="font-semibold text-ink">{entry.ranked.selectedYear}.</span>
          ),
        },
        {
          label: "Medijana cene",
          render: (entry) => (
            <span className="font-display text-xl font-bold text-ink">
              {formatEur(entry.price.medianEur)}
            </span>
          ),
        },
        {
          label: "Raspon cena",
          render: (entry) =>
            `${formatEur(entry.price.minEur)} – ${formatEur(entry.price.maxEur)}`,
        },
        {
          label: "Broj oglasa",
          render: (entry) => plural(entry.price.adsCount, ADS_FORMS),
        },
        {
          label: "Datum cene",
          render: (entry) => <PriceFreshness date={entry.price.date} now={now} />,
        },
        {
          label: "Izvor cene",
          render: (entry) => <PriceSourceCell price={entry.price} />,
        },
      ],
    },
    {
      title: "Motor i performanse",
      rows: [
        { label: "Motor", render: (entry) => entry.variant.engine },
        { label: "Gorivo", render: (entry) => fuelLabel(entry.variant.fuel) },
        { label: "Snaga", render: (entry) => `${entry.variant.hp} ks` },
        { label: "Menjač", render: (entry) => gearboxLabel(entry.variant.gearbox) },
        { label: "Karoserija", render: (entry) => bodyLabel(entry.variant.body) },
        { label: "Masa", render: (entry) => formatKg(entry.variant.weightKg) },
        {
          label: "0–100 km/h",
          render: (entry) => `${formatDecimal(entry.variant.zeroTo100Sec)} s`,
        },
        {
          label: "Potrošnja",
          render: (entry) =>
            formatConsumption(entry.variant.consumptionL100km, entry.variant.fuel),
        },
        {
          label: "Odnos snaga/masa",
          render: (entry) =>
            `${Math.round((entry.variant.hp / entry.variant.weightKg) * 1000)} ks/t`,
        },
      ],
    },
    {
      title: "Bezbednost i oprema",
      rows: [
        {
          label: "Bezbednost",
          render: (entry) => (
            <span className="font-semibold text-ink">★ {entry.variant.safetyRating}/5</span>
          ),
        },
        {
          label: "Broj stavki opreme",
          render: (entry) => plural(splitEquipment(entry.variant.equipment).length, EQUIPMENT_FORMS),
        },
        {
          label: "Oprema",
          render: (entry) => (
            <span className="text-[13px] leading-5 text-muted">
              {splitEquipment(entry.variant.equipment).join(", ") || "Nije uneto"}
            </span>
          ),
        },
      ],
    },
    {
      title: `Ocene za stil „${styleLabels[style]}“`,
      rows: [
        {
          label: "Ukupna ocena",
          render: (entry) => (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className="font-display text-2xl font-bold text-forest">
                {formatDecimal(entry.ranked.overallScore)}
                <span className="text-xs font-normal text-muted">/100</span>
              </span>
              {entry.ranked.overallScore === bestScore ? (
                <span className="rounded-full bg-mint px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-forest">
                  Najbolja ocena
                </span>
              ) : null}
            </span>
          ),
        },
        ...activeComponents.map((component) => ({
          label: `${scoreComponentLabels[component]} (${STYLE_WEIGHTS[style][component]}%)`,
          render: (entry: CompareEntry) => (
            <span className="inline-flex items-center gap-2">
              <span className="font-semibold tabular-nums text-ink">
                {formatDecimal(entry.ranked.componentScores[component])}
              </span>
              <span className="text-xs text-muted">/100</span>
            </span>
          ),
        })),
        {
          label: "Ocena vlasnika (prosek)",
          render: (entry) => {
            const owner = entry.ranked.ownerRating;
            if (!owner.hasEnoughData) {
              return (
                <span className="flex flex-col gap-1 text-xs text-muted">
                  <span className="w-fit rounded-full bg-amber-soft px-2 py-0.5 font-semibold text-ink ring-1 ring-[#e6c88f]">
                    Malo podataka
                  </span>
                  <span>
                    {plural(owner.count, REVIEW_FORMS)}
                    {owner.overallAverage !== null
                      ? ` · prosek ${formatDecimal(owner.overallAverage)}/5`
                      : ""}
                  </span>
                </span>
              );
            }
            return (
              <span>
                <span className="font-semibold text-ink">
                  {owner.overallAverage !== null ? `${formatDecimal(owner.overallAverage)}/5` : "—"}
                </span>{" "}
                <span className="text-xs text-muted">({plural(owner.count, REVIEW_FORMS)})</span>
              </span>
            );
          },
        },
        {
          label: "Prednosti",
          render: (entry) => (
            <ul className="space-y-1.5 text-[13px] leading-5">
              {entry.ranked.pros.map((pro, index) => (
                <li key={`${index}-${pro}`} className="flex gap-1.5">
                  <span aria-hidden className="text-moss">
                    ✓
                  </span>
                  <span>{pro}</span>
                </li>
              ))}
            </ul>
          ),
        },
        {
          label: "Mane",
          render: (entry) => (
            <ul className="space-y-1.5 text-[13px] leading-5">
              {entry.ranked.cons.map((con, index) => (
                <li key={`${index}-${con}`} className="flex gap-1.5">
                  <span aria-hidden className="text-ember">
                    –
                  </span>
                  <span>{con}</span>
                </li>
              ))}
            </ul>
          ),
        },
        {
          label: "Tipični kvarovi",
          render: (entry) => {
            const issues = sortIssues(entry.variant.issues);
            if (issues.length === 0) {
              return <span className="text-muted">Nema evidentiranih poznatih kvarova.</span>;
            }
            return (
              <ul className="space-y-2 text-[13px] leading-5">
                {issues.map((issue) => (
                  <li key={issue.id}>
                    <span className="font-medium text-ink">{issue.title}</span>
                    <span className="block text-xs text-muted">
                      {severityLabel(issue.severity)} rizik · do{" "}
                      {formatEur(issue.estimatedRepairCostEur)}
                    </span>
                  </li>
                ))}
              </ul>
            );
          },
        },
      ],
    },
  ];

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main id="sadrzaj" className="mx-auto max-w-6xl px-5 pt-6 sm:px-8">
        <nav aria-label="Putanja" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <Link href="/" className="transition-colors hover:text-ink">
            Početna
          </Link>
          <span aria-hidden>/</span>
          <span className="text-ink">Poređenje</span>
        </nav>

        <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
              Poređenje automobila
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Uporedo: {plural(entries.length, { one: "automobil", few: "automobila", many: "automobila" })}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              Ista pravila važe kao na listi: prvo podaci, zatim ocena za izabrani stil.{" "}
              {styleDescriptions[style]} Vrednost za novac se računa u odnosu na sve automobile u
              bazi, pa je ista kao na listi rezultata i na stranici automobila.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <ShareButton label="Podeli poređenje" />
            <Link href="/#rezultati" className={secondaryButtonClass}>
              Promeni izbor na listi
            </Link>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-muted">Stil poređenja:</span>
          {STYLES.map((styleOption) => (
            <Link
              key={styleOption}
              href={`/poredjenje?auta=${auta}&stil=${styleOption}`}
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

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {entries.map((entry) => {
            const { car, variant, price, ranked, item } = entry;
            const isDemo = car.isDemo || variant.isDemo || price.isDemo;
            return (
              <article
                key={`${item.variantId}:${item.modelYear}`}
                className="flex flex-col gap-4 rounded-[28px] border border-line bg-surface p-5 shadow-[0_20px_50px_-45px_rgba(19,37,30,0.5)]"
              >
                <div className="aspect-[2/1] w-full overflow-hidden rounded-2xl border border-line bg-paper">
                  <CarIllustration
                    make={car.make}
                    model={car.model}
                    body={variant.body}
                    className="block h-full w-full"
                  />
                </div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-moss">
                        {ranked.selectedYear}. · {fuelLabel(variant.fuel)} · {variant.hp} ks
                      </p>
                      {isDemo ? <DemoBadge /> : null}
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-bold leading-tight text-ink">
                      {car.make} {car.model}{" "}
                      <span className="font-normal text-muted">{variant.engine}</span>
                    </h2>
                  </div>
                  <CompareRemoveButton item={item} className="shrink-0" />
                </div>

                <div className="rounded-2xl bg-paper/70 p-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Ukupna ocena
                    </span>
                    <span className="font-display text-3xl font-bold leading-none text-forest">
                      {formatDecimal(ranked.overallScore)}
                      <span className="text-xs font-normal text-muted">/100</span>
                    </span>
                  </div>
                  <div className="mt-3">
                    <ScoreChips result={ranked} style={style} />
                  </div>
                </div>

                <div>
                  <p className="font-display text-2xl font-bold leading-none text-ink">
                    {formatEur(price.medianEur)}
                  </p>
                  <p className="mt-1.5 text-xs text-muted">
                    Raspon {formatEur(price.minEur)} – {formatEur(price.maxEur)} ·{" "}
                    {plural(price.adsCount, ADS_FORMS)}
                  </p>
                  <PriceFreshness date={price.date} now={now} className="mt-1.5" />
                </div>

                <Link
                  href={`/automobili/${variant.id}?godiste=${ranked.selectedYear}&stil=${style}`}
                  className={`${primaryButtonClass} mt-auto w-full`}
                >
                  Detalji i osvrti
                  <span aria-hidden>→</span>
                </Link>
              </article>
            );
          })}
        </div>

        <section aria-label="Detaljno poređenje" className="mt-6">
          <div className="overflow-x-auto rounded-[28px] border border-line bg-surface">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Detaljno poređenje izabranih automobila po specifikacijama, cenama, ocenama i
                poznatim kvarovima
              </caption>
              <thead>
                <tr className="bg-forest text-white">
                  <th
                    scope="col"
                    className="w-48 px-4 py-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70"
                  >
                    Kriterijum
                  </th>
                  {entries.map((entry) => (
                    <th
                      key={`${entry.item.variantId}:${entry.item.modelYear}`}
                      scope="col"
                      className="min-w-[220px] px-4 py-4 align-top"
                    >
                      <span className="block font-display text-lg font-bold leading-tight">
                        {entry.car.make} {entry.car.model}
                      </span>
                      <span className="mt-0.5 block text-xs font-normal text-white/70">
                        {entry.variant.engine} · {entry.ranked.selectedYear}.
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <FragmentGroup
                    key={group.title}
                    group={group}
                    entries={entries}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted">
            Tabela je šira od mobilnog ekrana — pomerite je vodoravno za detalje. Ocene i prednosti
            se odnose na izabrani stil „{styleLabels[style]}“ i automobile u ovom poređenju, dok je
            vrednost za novac izračunata prema celoj bazi vozila.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function FragmentGroup({ group, entries }: { group: CompareGroup; entries: CompareEntry[] }) {
  return (
    <>
      <tr>
        <th
          scope="colgroup"
          colSpan={entries.length + 1}
          className="border-t border-line bg-paper/80 px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-moss"
        >
          {group.title}
        </th>
      </tr>
      {group.rows.map((row) => (
        <tr key={row.label} className="align-top">
          <th
            scope="row"
            className="border-t border-line/70 px-4 py-3 text-xs font-semibold text-muted"
          >
            {row.label}
          </th>
          {entries.map((entry) => (
            <td
              key={`${entry.item.variantId}:${entry.item.modelYear}`}
              className="border-t border-line/70 px-4 py-3 leading-6 text-ink/85"
            >
              {row.render(entry)}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
