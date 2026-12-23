import Link from "next/link";
import { after } from "next/server";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { QuickSearchBar, type QuickSearchExample } from "@/components/QuickSearchBar";
import { RankedCarCard } from "@/components/RankedCarCard";
import { SaveSearchForm } from "@/components/SaveSearchForm";
import { SearchFilters } from "@/components/SearchFilters";
import { ShareButton } from "@/components/ShareButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { prisma } from "@/lib/prisma";
import { parseQuickSearch } from "@/lib/quick-search";
import { queryFromFilters } from "@/lib/saved-searches";
import { CAR_FORMS, plural } from "@/lib/format";
import { styleDescriptions, styleLabels, scoreComponentLabels } from "@/lib/labels";
import { collectAvailableYears, searchCarsWithFallback } from "@/lib/ranking";
import { SCORE_COMPONENTS, STYLE_WEIGHTS } from "@/lib/ranking-config";
import { hasActiveHardFilters, parseSearchFilters, type RawSearchParams } from "@/lib/search-filters";
import { STYLES } from "@/lib/domain";
import { getCatalog } from "@/lib/cars";

const QUICK_SEARCH_EXAMPLES: QuickSearchExample[] = [
  { label: "Auti 2000–2010 do 4.000 €", query: "2000-2010 do 4000" },
  { label: "Auti 2000–2010", query: "2000-2010" },
  { label: "Golf dizel do 12.000 €", query: "golf dizel do 12000" },
  { label: "Porodični karavan od 2016.", query: "porodicni karavan od 2016" },
  { label: "Gradski hibrid do 11.000 €", query: "gradski hibrid do 11000" },
  { label: "Sportski do 20.000 €", query: "sportski do 20000" },
  { label: "Ekonomičan auto do 8.000 €", query: "ekonomican auto do 8000" },
  { label: "Automatski SUV do 18.000 €", query: "automatski SUV do 18000" },
];

function HeroStat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
      <dd className="mt-1 font-display text-3xl font-bold leading-none tracking-tight text-forest">
        {value}
      </dd>
    </div>
  );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const rawParams = await searchParams;
  const quickRawValue = Array.isArray(rawParams.q) ? rawParams.q[0] : rawParams.q;
  const quickRaw = quickRawValue?.trim() ?? "";
  const quickInfo = quickRaw !== "" ? parseQuickSearch(quickRaw) : null;
  const filters = parseSearchFilters(rawParams);
  const catalog = await getCatalog();
  const now = new Date();
  const { results, fallbackUsed } = searchCarsWithFallback(catalog, filters, now);
  const availableYears = collectAvailableYears(catalog);
  // If the free-text part was dropped by the fallback, do not store it in saved-search links.
  const actionFilters = fallbackUsed ? { ...filters, text: undefined } : filters;
  const query = queryFromFilters(actionFilters);

  const quickSuggestions = Array.from(
    new Set(
      catalog.flatMap((car) => [
        `${car.make} ${car.model}`,
        ...car.variants.map((variant) => `${car.make} ${car.model} ${variant.engine}`),
      ]),
    ),
  ).slice(0, 80);

  // Privacy-friendly analytics: only filter values and result count, no IP, cookies or user ids.
  after(async () => {
    try {
      await prisma.searchLog.create({
        data: {
          style: filters.style,
          maxBudget: filters.maxBudget ?? null,
          maxHp: filters.maxHp ?? null,
          fuel: filters.fuel ?? null,
          gearbox: filters.gearbox ?? null,
          body: filters.body ?? null,
          minYear: filters.minYear ?? null,
          resultCount: results.length,
        },
      });
    } catch (error) {
      console.error("Statistika pretrage nije upisana:", error);
    }
  });

  const variantCount = catalog.reduce((sum, car) => sum + car.variants.length, 0);
  const approvedReviewCount = catalog.reduce(
    (sum, car) => sum + car.variants.reduce((variantSum, variant) => variantSum + variant.reviews.length, 0),
    0,
  );

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main id="sadrzaj">
        <section className="relative overflow-hidden border-b border-line/60">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-24 top-6 h-72 w-72 rounded-full bg-mint opacity-70 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -left-24 bottom-0 h-64 w-64 rounded-full bg-amber-soft opacity-60 blur-3xl"
          />
          <div className="relative mx-auto max-w-6xl px-5 pb-10 pt-10 sm:px-8 sm:pb-12 sm:pt-14">
            <p className="inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-moss">
              <span aria-hidden className="h-px w-7 bg-moss" />
              Polovni automobili u Srbiji
            </p>
            <div className="mt-4 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <h1 className="font-display text-[2.5rem] leading-[1.05] tracking-[-0.02em] text-ink sm:text-5xl lg:text-[3.7rem]">
                  Nađi pravi polovni auto.
                  <span className="mt-1 block italic text-ember">Znaš zašto.</span>
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-7 text-muted">
                  Uporedi cene po godištima, poznate kvarove i iskustva vlasnika. Izaberi stil
                  kupovine i dobij rangiranu listu sa jasnim razlozima za svako mesto — bez
                  nagađanja i bez skrejpovanja oglasa.
                </p>
              </div>

              <dl className="flex shrink-0 flex-wrap gap-x-7 gap-y-3 lg:justify-end">
                <HeroStat value={catalog.length} label="modela" />
                <HeroStat value={variantCount} label="varijanti" />
                <HeroStat value={approvedReviewCount} label="odobrenih osvrta" />
              </dl>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pt-8 sm:px-8">
          <QuickSearchBar
            initialQuery={quickRaw}
            recognized={quickInfo?.recognized}
            suggestions={quickSuggestions}
            examples={QUICK_SEARCH_EXAMPLES}
          />
        </section>

        <section className="mx-auto max-w-6xl px-5 pt-5 sm:px-8">
          <div className="flex flex-col gap-3 rounded-2xl border border-[#e7c98f] bg-amber-soft/80 px-4 py-3.5 sm:flex-row sm:items-start sm:gap-4 sm:px-5">
            <span
              aria-hidden
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ember font-display text-sm font-bold text-white"
            >
              !
            </span>
            <p className="text-sm leading-6 text-ink/85">
              <strong className="font-semibold text-ink">DEMO podaci:</strong> kartice sa DEMO
              oznakom prikazuju izmišljene primere specifikacija, cena, kvarova i osvrta napravljene
              za razvoj aplikacije. Ne koristite ih kao stvarne informacije pri kupovini. Cene koje
              administrator unese i osvrti korisnika nakon odobrenja ne nose DEMO oznaku i imaju
              svoj izvor, odnosno autora.
            </p>
          </div>
        </section>

        <section id="pretraga" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-6 sm:px-8">
          <SearchFilters filters={filters} availableYears={availableYears} />
        </section>

        <section id="rezultati" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-10 sm:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                Rangirana lista
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                {results.length === 0
                  ? "Nema rezultata za izabrane filtere"
                  : `Pronašli smo ${plural(results.length, CAR_FORMS)}`}
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
                <span className="font-semibold text-ink">Stil: {styleLabels[filters.style]}.</span>{" "}
                {styleDescriptions[filters.style]} Za svaku varijantu je izabrano najnovije godište
                koje zadovoljava filtere.
              </p>
              {results.length > 0 ? (
                <div className="mt-4 flex flex-wrap items-start gap-2">
                  <SaveSearchForm query={query} resultCount={results.length} />
                  <ShareButton label="Podeli pretragu" />
                </div>
              ) : null}
            </div>
            {hasActiveHardFilters(filters) ? (
              <Link href="/#rezultati" className={`${secondaryButtonClass} shrink-0`}>
                Poništi filtere
              </Link>
            ) : null}
          </div>

          {fallbackUsed && filters.text ? (
            <div
              role="status"
              className="mt-5 rounded-2xl border border-[#e7c98f] bg-amber-soft/80 px-4 py-3.5 text-sm leading-6 text-ink/85"
            >
              <strong className="font-semibold text-ink">
                Nema poklapanja za „{filters.text}“.
              </strong>{" "}
              Nismo pronašli vozilo sa tim pojmom u bazi, pa prikazujemo sve automobile koji
              odgovaraju ostalim delovima upita (budžet, gorivo, godište, stil…). Probajte kraći
              pojam — na primer deo naziva marke, modela ili motora.
            </div>
          ) : null}

          <div className="sticky top-16 z-20 -mx-5 mt-5 border-y border-line/70 bg-paper/95 px-5 py-2 backdrop-blur sm:-mx-8 sm:px-8 lg:hidden">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted">
                <strong className="font-semibold text-ink">{results.length}</strong>{" "}
                {plural(results.length, { one: "rezultat", few: "rezultata", many: "rezultata" })} ·{" "}
                {styleLabels[filters.style]}
              </span>
              <Link href="#pretraga" className="font-semibold text-moss">
                Izmeni filtere ↑
              </Link>
            </div>
          </div>

          {results.length > 0 ? (
            <div className="mt-5 space-y-5">
              {results.map((result) => (
                <RankedCarCard
                  key={`${result.variant.id}:${result.selectedYear}`}
                  result={result}
                  style={filters.style}
                />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-[28px] border border-dashed border-line bg-surface/80 px-6 py-10 text-center">
              <p className="font-display text-2xl font-bold text-ink">Trenutno nema poklapanja</p>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
                Nijedna varijanta iz baze ne zadovoljava sve izabrane uslove. Probajte da povećate
                budžet, smanjite maksimalnu snagu ili izaberete blaže godište, gorivo ili karoseriju.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Link href="/#pretraga" className={primaryButtonClass}>
                  Promeni filtere
                </Link>
                <Link href="/#rezultati" className={secondaryButtonClass}>
                  Poništi sve filtere
                </Link>
              </div>
            </div>
          )}
        </section>

        <section id="kako-racunamo" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-16 sm:px-8 sm:pt-20">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
              Transparentno rangiranje
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Kako se računa ocena
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              Svaki stil kupovine ima svoje pondere. Prvo se primenjuju tvrdi filteri, zatim se
              svaka komponenta ocenjuje od 0 do 100 i na kraju se računa ponderisani zbir. Svi
              ponderi se nalaze u jednoj konfiguraciji (<code className="rounded bg-paper px-1.5 py-0.5 text-xs text-ink">src/lib/ranking-config.ts</code>).
            </p>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {STYLES.map((style) => {
              const active = SCORE_COMPONENTS.filter(
                (component) => STYLE_WEIGHTS[style][component] > 0,
              );
              const selected = style === filters.style;
              return (
                <div
                  key={style}
                  className={`rounded-2xl border p-4 ${
                    selected
                      ? "border-forest bg-mint/40 shadow-[0_14px_35px_-30px_rgba(19,37,30,0.6)]"
                      : "border-line bg-surface/70"
                  }`}
                >
                  <p className="font-display text-lg font-bold leading-tight text-ink">
                    {styleLabels[style]}
                    {selected ? (
                      <span className="ml-2 align-middle font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-moss">
                        aktivan
                      </span>
                    ) : null}
                  </p>
                  <ul className="mt-2.5 space-y-1 text-xs text-muted">
                    {active.map((component) => (
                      <li key={component} className="flex items-center justify-between gap-2">
                        <span>{scoreComponentLabels[component]}</span>
                        <span className="font-semibold text-ink">
                          {STYLE_WEIGHTS[style][component]}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-line bg-surface/70 p-4 text-xs leading-5 text-muted">
              <p className="text-sm font-semibold text-ink">Ocena vlasnika i komfor</p>
              <p className="mt-1.5">
                Koristi se ponderisani (Bayesian) prosek: ocena se uvlači ka neutralnoj 3,5/5 dok
                auto nema više osvrta, a puna težina stvarnih ocena dolazi sa 5 odobrenih osvrta.
                Zato automobil sa malo osvrta ne može da pobedi onaj sa mnogo dobrih. Ispod 5
                osvrta prikazujemo oznaku „Malo podataka“.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-surface/70 p-4 text-xs leading-5 text-muted">
              <p className="text-sm font-semibold text-ink">Budžet, godište i cene</p>
              <p className="mt-1.5">
                Automobil ulazi u budžet ako je medijana cene za to godište unutar budžeta. Za
                svaku varijantu biramo najnovije godište koje zadovoljava filtere, uz najnoviji
                snimak cene za to godište. Cene starije od 30 dana dobijaju oznaku „Zastarelo“.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-surface/70 p-4 text-xs leading-5 text-muted">
              <p className="text-sm font-semibold text-ink">Šta ulazi u pojedine ocene</p>
              <p className="mt-1.5">
                Pouzdanost zavisi od ozbiljnosti i cene poznatih kvarova. Troškovi vožnje dolaze iz
                potrošnje i faktora goriva. Bezbednost i oprema kombinuju zvezdice i broj stavki
                opreme. Performanse čine odnos snaga/masa i 0–100 km/h. Vrednost za novac poredi
                ono što auto nudi sa cenom u odnosu na sve automobile u bazi — najbolji odnos
                koristi i cene nosi ocenu 100, bez obzira na to koje ste filtere izabrali.
              </p>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
