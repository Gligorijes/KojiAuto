import { MIN_REVIEWS_FOR_RATING } from "@/lib/domain";
import { formatDecimal, formatEur, formatNumber } from "@/lib/format";
import { bodyLabel, fuelLabel, gearboxLabel } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function getDemoCars() {
  return prisma.carModel.findMany({
    orderBy: [{ make: "asc" }, { model: "asc" }],
    include: {
      variants: {
        orderBy: [{ hp: "asc" }, { engine: "asc" }],
        include: {
          prices: { orderBy: [{ modelYear: "asc" }, { date: "desc" }] },
          reviews: { where: { approved: true }, select: { id: true } },
        },
      },
      _count: { select: { knownIssues: true } },
    },
  });
}

type DemoCar = Awaited<ReturnType<typeof getDemoCars>>[number];
type DemoVariant = DemoCar["variants"][number];

function LogoMark() {
  return (
    <span className="relative inline-grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-forest font-display text-xl font-bold leading-none text-white shadow-sm">
      K
      <span
        aria-hidden
        className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-ember ring-2 ring-paper"
      />
    </span>
  );
}

function DemoBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink ring-1 ring-[#e6c88f]">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ember" />
      DEMO
    </span>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
      <dd className="mt-1.5 font-display text-4xl font-bold leading-none tracking-tight text-forest">
        {formatNumber(value)}
      </dd>
    </div>
  );
}

function variantCountLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} varijanta`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} varijante`;
  return `${count} varijanti`;
}

function issueCountLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} poznat kvar`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} poznata kvara`;
  return `${count} poznatih kvarova`;
}

function VariantRow({ variant }: { variant: DemoVariant }) {
  const approvedReviews = variant.reviews.length;
  const hasEnoughReviews = approvedReviews >= MIN_REVIEWS_FOR_RATING;
  const specs = [
    fuelLabel(variant.fuel),
    `${variant.hp} ks`,
    gearboxLabel(variant.gearbox),
    bodyLabel(variant.body),
  ];

  return (
    <div className="rounded-2xl border border-line/80 bg-paper/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div>
          <h4 className="text-[15px] font-semibold leading-snug text-ink">{variant.engine}</h4>
          <p className="mt-1 text-[13px] leading-5 text-muted">{specs.join(" · ")}</p>
        </div>
        <span
          className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-[11px] font-semibold text-forest"
          title={`Euro NCAP ocena: ${variant.safetyRating}/5`}
        >
          <span aria-hidden>★</span> {variant.safetyRating}/5 bezbednost
        </span>
      </div>

      <div className="mt-3.5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          Medijana cene po godištu (DEMO)
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {variant.prices.map((price) => (
            <span
              key={price.id}
              className="inline-flex items-baseline gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs"
            >
              <span className="font-semibold text-ink">{price.modelYear}</span>
              <span aria-hidden className="text-muted/50">
                ·
              </span>
              <span className="font-semibold text-forest">{formatEur(price.medianEur)}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-muted">
        {hasEnoughReviews ? (
          <span>
            <span className="font-semibold text-ink">{approvedReviews}</span> odobrenih osvrta
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-2 py-0.5 font-semibold text-ink">
            Malo podataka
            <span className="font-normal text-ink/70">
              ({approvedReviews} {approvedReviews === 1 ? "osvrt" : "osvrta"})
            </span>
          </span>
        )}
        <span className="tabular-nums">
          0–100 km/h: {formatDecimal(variant.zeroTo100Sec)} s ·{" "}
          {formatDecimal(variant.consumptionL100km)} l/100 km
        </span>
      </div>
    </div>
  );
}

function DemoCarCard({ car }: { car: DemoCar }) {
  return (
    <article className="flex flex-col rounded-[28px] border border-line bg-surface p-5 shadow-[0_18px_45px_-38px_rgba(19,37,30,0.5)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss">DEMO model</p>
          <h3 className="mt-1.5 font-display text-[26px] font-bold leading-tight tracking-tight text-ink">
            {car.make} {car.model}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {car.generation} · Proizvodnja {car.productionFrom}–{car.productionTo}.
          </p>
        </div>
        <DemoBadge />
      </div>

      <div className="mt-5 space-y-3">
        {car.variants.map((variant) => (
          <VariantRow key={variant.id} variant={variant} />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line/80 pt-4 text-xs text-muted">
        <span>{variantCountLabel(car.variants.length)} u DEMO bazi</span>
        <span>{issueCountLabel(car._count.knownIssues)} · DEMO</span>
      </div>
    </article>
  );
}

export default async function HomePage() {
  const cars = await getDemoCars();

  const stats = {
    models: cars.length,
    variants: cars.reduce((sum, car) => sum + car.variants.length, 0),
    prices: cars.reduce(
      (sum, car) => sum + car.variants.reduce((variantSum, variant) => variantSum + variant.prices.length, 0),
      0,
    ),
    approvedReviews: cars.reduce(
      (sum, car) => sum + car.variants.reduce((variantSum, variant) => variantSum + variant.reviews.length, 0),
      0,
    ),
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line/70 bg-paper/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <a href="#" className="flex items-center gap-3" aria-label="KojiAuto — početna">
            <LogoMark />
            <span className="font-display text-[22px] font-bold leading-none tracking-tight text-ink">
              Koji<span className="text-ember">Auto</span>
            </span>
          </a>
          <nav className="flex items-center gap-4" aria-label="Glavna navigacija">
            <a
              href="#demo-vozila"
              className="hidden text-sm font-medium text-muted transition-colors hover:text-ink sm:inline-flex"
            >
              DEMO vozila
            </a>
            <a
              href="#demo-vozila"
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-moss sm:text-sm"
            >
              Pregledaj modele
              <span aria-hidden>↓</span>
            </a>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-24 top-8 h-72 w-72 rounded-full bg-mint opacity-70 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -left-24 bottom-0 h-64 w-64 rounded-full bg-amber-soft opacity-60 blur-3xl"
          />

          <div className="relative mx-auto grid max-w-6xl gap-12 px-5 pb-14 pt-12 sm:px-8 sm:pt-16 lg:grid-cols-[1.12fr_0.88fr] lg:items-center lg:pb-20 lg:pt-20">
            <div>
              <p className="inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-moss">
                <span aria-hidden className="h-px w-7 bg-moss" />
                Polovni automobili u Srbiji
              </p>
              <h1 className="mt-5 font-display text-[2.65rem] leading-[1.04] tracking-[-0.02em] text-ink sm:text-6xl lg:text-[4.1rem]">
                Nađi pravi polovni auto.
                <span className="mt-2 block italic text-ember">Znaš zašto.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">
                KojiAuto pomaže kupcima u Srbiji da uporede modele, cene po godištima, poznate
                kvarove i iskustva vlasnika — na jednom mestu i bez nagađanja.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#demo-vozila"
                  className="group inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3.5 text-sm font-semibold text-white shadow-[0_16px_30px_-16px_rgba(23,62,50,0.8)] transition-colors hover:bg-moss"
                >
                  Pregledaj DEMO modele
                  <span aria-hidden className="transition-transform group-hover:translate-y-0.5">
                    ↓
                  </span>
                </a>
                <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-4 py-2.5 text-sm text-muted">
                  <span aria-hidden className="h-2 w-2 rounded-full bg-ember" />
                  Cene u evrima
                </span>
              </div>
            </div>

            <aside aria-label="Sadržaj DEMO baze">
              <div className="rounded-[28px] border border-line bg-surface p-6 shadow-[0_30px_70px_-42px_rgba(19,37,30,0.45)] sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                      U bazi trenutno
                    </p>
                    <h2 className="mt-2 font-display text-2xl leading-tight text-ink">
                      Demo baza na jednom mestu
                    </h2>
                  </div>
                  <DemoBadge />
                </div>

                <dl className="mt-7 grid grid-cols-2 gap-x-4 gap-y-6">
                  <Stat value={stats.models} label="modela automobila" />
                  <Stat value={stats.variants} label="varijanti motora" />
                  <Stat value={stats.prices} label="unosa cena" />
                  <Stat value={stats.approvedReviews} label="odobrenih osvrta" />
                </dl>

                <div className="mt-7 rounded-2xl bg-paper px-4 py-3.5 text-sm leading-6 text-muted">
                  <span className="font-semibold text-ink">Sve je označeno kao DEMO.</span> Ni jedan
                  podatak u bazi nije stvarna ponuda, specifikacija ili iskustvo vlasnika.
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section aria-label="Važna napomena o podacima" className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex flex-col gap-4 rounded-3xl border border-[#e7c98f] bg-amber-soft/80 p-5 sm:flex-row sm:items-start sm:gap-5 sm:p-6">
            <span
              aria-hidden
              className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-ember font-display text-xl font-bold text-white"
            >
              !
            </span>
            <div>
              <h2 className="font-display text-xl font-bold text-ink">
                DEMO podaci — ništa ovde nije stvarna ponuda
              </h2>
              <p className="mt-1.5 max-w-4xl text-sm leading-6 text-ink/80 sm:text-[15px] sm:leading-7">
                Automobili su navedeni samo kao primeri modela, a sve specifikacije, cene, poznati
                kvarovi i osvrti u ovoj verziji su izmišljeni DEMO podaci napravljeni isključivo za
                razvoj aplikacije. Ne koristite ih kao stvarne informacije pri kupovini. Stvarni
                podaci u narednim fazama dobijaju izvor i datum.
              </p>
            </div>
          </div>
        </section>

        <section id="demo-vozila" className="mx-auto max-w-6xl scroll-mt-24 px-5 pt-16 sm:px-8 sm:pt-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-moss">
                DEMO katalog
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Deset modela u bazi
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-muted">
              Pregled svih DEMO modela i varijanti sa medijanama cena po godištima. Filteri i
              rangiranje po stilu kupovine dolaze u sledećoj fazi.
            </p>
          </div>

          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            {cars.map((car) => (
              <DemoCarCard key={car.id} car={car} />
            ))}
          </div>

          <p className="mt-6 text-center text-sm text-muted">
            Sve prikazane cene su DEMO medijane u evrima i nisu ponude prodavaca.
          </p>
        </section>
      </main>

      <footer className="mt-20 border-t border-line bg-surface/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-3">
            <LogoMark />
            <div>
              <p className="font-display text-lg font-bold leading-none text-ink">
                Koji<span className="text-ember">Auto</span>
              </p>
              <p className="mt-1.5 text-xs text-muted">Vodič za polovne automobile u Srbiji.</p>
            </div>
          </div>
          <p className="max-w-md text-xs leading-5 text-muted sm:text-right">
            Trenutna verzija prikazuje isključivo DEMO podatke. Cene su u evrima, a svaki stvarni
            podatak u narednim fazama dobija izvor i datum.
          </p>
        </div>
      </footer>
    </div>
  );
}
