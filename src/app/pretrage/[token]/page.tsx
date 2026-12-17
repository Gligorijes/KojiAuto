import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteSavedSearchAction, sendSavedSearchTestAction } from "@/actions/saved-searches";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { RankedCarCard } from "@/components/RankedCarCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getCatalog } from "@/lib/cars";
import { formatDate, plural } from "@/lib/format";
import { searchCars } from "@/lib/ranking";
import {
  describeFilters,
  filtersFromQuery,
  findSavedSearchByToken,
} from "@/lib/saved-searches";

export const metadata: Metadata = {
  title: "Sačuvana pretraga",
  robots: { index: false },
};

export default async function SavedSearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ test?: string }>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const saved = await findSavedSearchByToken(token);
  if (!saved) notFound();

  const filters = filtersFromQuery(saved.query);
  const catalog = await getCatalog();
  const now = new Date();
  const { results } = searchCars(catalog, filters, now);
  const active = !saved.unsubscribedAt;
  const searchHref = `/?${saved.query}#rezultati`;

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main id="sadrzaj" className="mx-auto max-w-6xl px-5 pt-6 sm:px-8">
        <div className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                  Sačuvana pretraga
                </p>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
                    active
                      ? "bg-mint text-forest ring-[#b7d6c6]"
                      : "bg-paper text-muted ring-line"
                  }`}
                >
                  {active ? "Aktivna — obaveštenja uključena" : "Odjavljena — obaveštenja isključena"}
                </span>
              </div>
              <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">
                Vaša pretraga automobila
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
                {describeFilters(filters)}
              </p>
              <p className="mt-2 break-all text-xs text-muted">
                Email za obaveštenja: <span className="font-semibold text-ink">{saved.email}</span> ·
                Sačuvano {formatDate(saved.createdAt)}
                {saved.lastNotifiedAt
                  ? ` · Poslednje obaveštenje ${formatDate(saved.lastNotifiedAt)}`
                  : ""}
              </p>
              {query.test ? (
                <p
                  role="status"
                  className="mt-3 rounded-2xl border border-[#b7d6c6] bg-mint/70 px-4 py-3 text-sm font-semibold text-forest"
                >
                  Probno obaveštenje je poslato na {saved.email}. Ako email nije podešen preko
                  RESEND_API_KEY, poruka se nalazi u administratorskom outbox-u.
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 flex-col gap-2">
              <Link href={searchHref} className={primaryButtonClass}>
                Otvori pretragu
                <span aria-hidden>→</span>
              </Link>
              {active ? (
                <>
                  <form action={sendSavedSearchTestAction}>
                    <input type="hidden" name="token" value={saved.token} />
                    <button type="submit" className={`${secondaryButtonClass} w-full`}>
                      Pošalji probno obaveštenje
                    </button>
                  </form>
                  <form action={deleteSavedSearchAction}>
                    <input type="hidden" name="token" value={saved.token} />
                    <button
                      type="submit"
                      className="inline-flex w-full items-center justify-center rounded-full border border-[#e7b8a5] bg-[#fdf1eb] px-4 py-2 text-xs font-semibold text-[#9a3412] transition-colors hover:bg-[#fbe3d6]"
                    >
                      Obriši pretragu i odjavi se
                    </button>
                  </form>
                </>
              ) : null}
            </div>
          </div>

          <div className="mt-5 rounded-2xl bg-paper/70 px-4 py-3 text-xs leading-5 text-muted">
            <strong className="font-semibold text-ink">Kako rade obaveštenja:</strong> kada se promeni
            skup rezultata ili cena nekog automobila u ovoj pretrazi (nakon unosa cene, CSV uvoza ili
            redovne provere), poslaćemo email sa novim i promenjenim automobilima. Link za upravljanje
            pretragom je jedinstven i nemojte ga deliti javno.
          </div>
        </div>

        <section className="mt-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                Trenutni rezultati
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
                Trenutno odgovara{" "}
                {plural(results.length, { one: "automobil", few: "automobila", many: "automobila" })}
              </h2>
            </div>
            <p className="text-xs text-muted">
              Prikazano {Math.min(results.length, 10)} od {results.length} rezultata
            </p>
          </div>

          {results.length > 0 ? (
            <div className="mt-5 space-y-5">
              {results.slice(0, 10).map((result) => (
                <RankedCarCard
                  key={`${result.variant.id}:${result.selectedYear}`}
                  result={result}
                  style={filters.style}
                />
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-muted">
              Trenutno nema automobila koji odgovaraju ovoj pretrazi. Ako se pojavi novi, dobićete
              obaveštenje na email.
            </p>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
