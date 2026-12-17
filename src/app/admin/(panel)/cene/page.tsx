import type { Metadata } from "next";
import { deletePriceAction } from "@/actions/admin-prices";
import { CsvImportWizard } from "@/components/admin/CsvImportWizard";
import { PriceForm } from "@/components/admin/PriceForm";
import { DemoBadge, OutdatedBadge } from "@/components/Badges";
import { dangerButtonClass } from "@/components/form/styles";
import { requirePermission } from "@/lib/auth";
import { formatDate, formatEur, plural } from "@/lib/format";
import { todayInputValue } from "@/lib/forms";
import { fuelLabel, gearboxLabel } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { PRICE_CSV_COLUMNS } from "@/lib/price-csv";
import { isPriceOutdated, priceAgeInDays } from "@/lib/ranking";

export const metadata: Metadata = {
  title: "Cene — administracija",
};

export default async function AdminPricesPage() {
  await requirePermission("prices");

  const [variants, recentPrices] = await Promise.all([
    prisma.variant.findMany({
      include: {
        carModel: { select: { make: true, model: true, generation: true, isDemo: true } },
      },
    }),
    prisma.price.findMany({
      where: { deletedAt: null },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 50,
      include: {
        variant: {
          include: {
            carModel: { select: { make: true, model: true, generation: true } },
          },
        },
      },
    }),
  ]);

  variants.sort(
    (a, b) =>
      a.carModel.make.localeCompare(b.carModel.make, "sr-Latn") ||
      a.carModel.model.localeCompare(b.carModel.model, "sr-Latn") ||
      a.carModel.generation.localeCompare(b.carModel.generation, "sr-Latn") ||
      a.hp - b.hp ||
      a.engine.localeCompare(b.engine, "sr-Latn"),
  );

  const priceOptions = variants.map((variant) => ({
    id: variant.id,
    label: `${variant.carModel.make} ${variant.carModel.model} ${variant.carModel.generation} — ${variant.engine} (${fuelLabel(variant.fuel)}, ${variant.hp} ks, ${gearboxLabel(variant.gearbox).toLowerCase()})${variant.isDemo ? " · DEMO" : ""}`,
  }));

  const now = new Date();
  const defaultDate = todayInputValue(now);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
          Administracija
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Cene
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Cene se unose ručno ili uvozom iz CSV fajla. Ne skrejpujemo polovniautomobili.com ni
          druge sajtove koji to zabranjuju. Svaka stvarna cena nosi datum i URL izvora, a ako se za
          isto godište unese više snimaka, u pretrazi se koristi najnoviji.
        </p>
      </div>

      <div className="rounded-2xl border border-[#e7c98f] bg-amber-soft/70 px-4 py-3.5 text-xs leading-5 text-ink/85">
        <strong className="font-semibold text-ink">Stvarni podaci:</strong> ručni unos i CSV uvoz
        upisuju cene bez DEMO oznake (<code className="rounded bg-white/50 px-1">isDemo: false</code>).
        Zato je URL izvora obavezan, a datum cene ne sme biti u budućnosti. Cene starije od 30
        dana automatski dobijaju oznaku „Zastarelo“ u pretrazi, poređenju i na stranici automobila.
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <PriceForm variants={priceOptions} defaultDate={defaultDate} />

        <div className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">CSV uvoz</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
            Uvezi više cena odjednom
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-muted">
            Izaberite CSV fajl, proverite mapiranje kolona i pregled prvih redova, pa potvrdite
            uvoz. Uvoz je sve-ili-ništa: ako bilo koji red sadrži grešku, nijedna cena iz tog fajla
            neće biti upisana.
          </p>

          <CsvImportWizard />

          <div className="mt-5 border-t border-line/80 pt-4 text-xs leading-5 text-muted">
            <p className="font-semibold text-ink">Obavezne kolone (prvi red je zaglavlje):</p>
            <div className="mt-2 overflow-x-auto rounded-xl bg-paper px-3 py-2 font-mono text-[11px] text-ink">
              {PRICE_CSV_COLUMNS.join(",")}
            </div>
            <ul className="mt-3 list-disc space-y-1 pl-4">
              <li>
                <code className="text-ink">variantId</code> — ID varijante (ispod u „Šifre varijanti“)
              </li>
              <li>
                <code className="text-ink">modelYear</code> — godište unutar proizvodnje varijante
              </li>
              <li>
                <code className="text-ink">minEur</code>, <code className="text-ink">medianEur</code>,{" "}
                <code className="text-ink">maxEur</code> — celi brojevi u evrima, min ≤ medijana ≤ max
              </li>
              <li>
                <code className="text-ink">adsCount</code> — broj oglasa (ceo broj ≥ 0)
              </li>
              <li>
                <code className="text-ink">source</code> — naziv izvora (npr. Ručni unos)
              </li>
              <li>
                <code className="text-ink">sourceUrl</code> — obavezan URL izvora (http/https)
              </li>
              <li>
                <code className="text-ink">date</code> — datum u formatu YYYY-MM-DD, ne u budućnosti
              </li>
              <li>
                <code className="text-ink">region</code> — opciono: region ili grad za koji cena
                važi (npr. Beograd)
              </li>
            </ul>
            <p className="mt-3">
              Nazivi kolona ne moraju biti identični — u čarobnjaku ih možete povezati ručno.
              Razdvajač može biti zapeta (,) ili tačka-zarez (;). Polja koja sadrže razdvajač
              stavite pod navodnike. Brojeve pišite bez razdvajača hiljada (npr. 12500).
            </p>
          </div>

          <details className="mt-4 rounded-2xl border border-line bg-paper/40 p-4">
            <summary className="cursor-pointer text-xs font-semibold text-moss">
              Šifre varijanti za CSV ({variants.length})
            </summary>
            <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1 text-xs">
              {variants.map((variant) => (
                <li
                  key={variant.id}
                  className="flex flex-col gap-0.5 border-b border-line/60 pb-2 last:border-b-0 last:pb-0"
                >
                  <span className="font-medium text-ink">
                    {variant.carModel.make} {variant.carModel.model} {variant.carModel.generation} —{" "}
                    {variant.engine} ({fuelLabel(variant.fuel)}, {variant.hp} ks)
                    {variant.isDemo ? " · DEMO" : ""}
                  </span>
                  <code className="select-all break-all text-[11px] text-muted">{variant.id}</code>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>

      <section>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
              Evidencija
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              Poslednje cene u bazi
            </h2>
          </div>
          <p className="text-xs text-muted">
            Prikazano najnovijih {recentPrices.length} unosa · DEMO cene se ne mogu brisati ovde
          </p>
        </div>

        <div className="mt-4 space-y-2.5">
          {recentPrices.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-muted">
              Još nema unetih cena.
            </p>
          ) : (
            recentPrices.map((price) => {
              const outdated = isPriceOutdated(price.date, now);
              const ageDays = priceAgeInDays(price.date, now);
              return (
                <article
                  key={price.id}
                  className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink">
                        {price.variant.carModel.make} {price.variant.carModel.model}{" "}
                        {price.variant.engine}{" "}
                        <span className="font-normal text-muted">· {price.modelYear}.</span>
                      </p>
                      {price.isDemo ? <DemoBadge /> : null}
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Min {formatEur(price.minEur)} · Medijana{" "}
                      <strong className="font-semibold text-ink">
                        {formatEur(price.medianEur)}
                      </strong>{" "}
                      · Max {formatEur(price.maxEur)} ·{" "}
                      {plural(price.adsCount, { one: "oglas", few: "oglasa", many: "oglasa" })}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span>
                        Izvor: {price.source}
                        {price.region ? ` · ${price.region}` : ""}
                      </span>
                      <span>Datum: {formatDate(price.date)}</span>
                      {outdated ? <OutdatedBadge ageDays={ageDays} /> : null}
                      {!price.isDemo && price.sourceUrl ? (
                        <a
                          href={price.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-moss underline decoration-moss/30 underline-offset-2 transition-colors hover:text-forest"
                        >
                          Izvor ↗
                        </a>
                      ) : null}
                    </p>
                  </div>

                  {!price.isDemo ? (
                    <form action={deletePriceAction} className="shrink-0">
                      <input type="hidden" name="priceId" value={price.id} />
                      <button type="submit" className={dangerButtonClass}>
                        Obriši cenu
                      </button>
                    </form>
                  ) : (
                    <span className="shrink-0 text-[11px] text-muted">DEMO cena</span>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
