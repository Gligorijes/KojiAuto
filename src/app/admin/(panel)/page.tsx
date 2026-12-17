import type { Metadata } from "next";
import Link from "next/link";
import { DAY_MS } from "@/lib/domain";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { requireAdmin } from "@/lib/auth";
import { REVIEW_FORMS, formatEur, plural } from "@/lib/format";
import { bodyLabel, fuelLabel, styleLabels } from "@/lib/labels";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { isPriceOutdated } from "@/lib/ranking";

export const metadata: Metadata = {
  title: "Administracija",
};

function StatCard({
  label,
  value,
  note,
  highlight = false,
}: {
  label: string;
  value: string;
  note: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-[24px] border p-5 ${
        highlight ? "border-[#efc1ad] bg-[#fdf1eb]" : "border-line bg-surface"
      }`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-2 font-display text-4xl font-bold leading-none tracking-tight text-ink">
        {value}
      </p>
      <p className="mt-2 text-xs leading-5 text-muted">{note}</p>
    </div>
  );
}

function topCounts(values: Array<string | null | undefined>, limit = 3): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const value of values) {
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ pristup?: string | string[] }>;
}) {
  const rawSearch = await searchParams;
  const denied =
    (Array.isArray(rawSearch.pristup) ? rawSearch.pristup[0] : rawSearch.pristup) === "odbijen";
  const session = await requireAdmin();
  const role = session.user.role;
  const now = new Date();
  const since = new Date(now.getTime() - 30 * DAY_MS);

  const [
    modelCount,
    variantCount,
    pendingReviewCount,
    approvedReviewCount,
    pendingCorrectionCount,
    prices,
    activeSavedSearchCount,
    emailStatusCounts,
    searchLogs,
  ] = await Promise.all([
    prisma.carModel.count(),
    prisma.variant.count(),
    prisma.review.count({ where: { approved: false, deletedAt: null } }),
    prisma.review.count({ where: { approved: true, deletedAt: null } }),
    prisma.specCorrection.count({ where: { status: "pending" } }),
    prisma.price.findMany({
      where: { deletedAt: null },
      select: { date: true, isDemo: true },
    }),
    prisma.savedSearch.count({ where: { unsubscribedAt: null } }),
    prisma.emailOutbox.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.searchLog.findMany({
      where: { createdAt: { gte: since } },
      select: { style: true, fuel: true, body: true, maxBudget: true, resultCount: true },
    }),
  ]);

  const outdatedCount = prices.filter((price) => isPriceOutdated(price.date, now)).length;
  const realPriceCount = prices.filter((price) => !price.isDemo).length;
  const failedEmails =
    emailStatusCounts.find((row) => row.status === "failed")?._count._all ?? 0;

  const searchesWithBudget = searchLogs.filter((log) => log.maxBudget !== null);
  const averageBudget =
    searchesWithBudget.length > 0
      ? Math.round(
          searchesWithBudget.reduce((sum, log) => sum + (log.maxBudget ?? 0), 0) /
            searchesWithBudget.length,
        )
      : null;
  const topStyles = topCounts(searchLogs.map((log) => log.style));
  const topFuels = topCounts(searchLogs.map((log) => log.fuel));
  const topBodies = topCounts(searchLogs.map((log) => log.body));

  return (
    <div className="space-y-7">
      {denied ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#efc1ad] bg-[#fdf1eb] px-4 py-3 text-sm font-semibold text-[#8a2f13]"
        >
          Nemate dozvolu za pristup toj stranici sa vašom rolom ({role}). Zatražite pristup od
          glavnog administratora.
        </div>
      ) : null}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
          Administracija
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Pregled
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Zdravo, {session.user.name}. Vidite stanje baze i prečice za poslove koje vaša rola
          dozvoljava. Sve izmene u admin panelu su stvarni podaci i beleže se u reviziji.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Modela u bazi"
          value={String(modelCount)}
          note={`${plural(variantCount, { one: "varijanta", few: "varijante", many: "varijanti" })} ukupno`}
        />
        <StatCard
          label="Osvrta na čekanju"
          value={String(pendingReviewCount)}
          note={`${plural(approvedReviewCount, REVIEW_FORMS)} odobreno i objavljeno`}
          highlight={pendingReviewCount > 0}
        />
        <StatCard
          label="Ispravki na čekanju"
          value={String(pendingCorrectionCount)}
          note="Predlozi korisnika za ispravku specifikacija"
          highlight={pendingCorrectionCount > 0}
        />
        <StatCard
          label="Cenovnih snimaka"
          value={String(prices.length)}
          note={`${realPriceCount} stvarnih (admin) · ${plural(outdatedCount, {
            one: "zastarela cena",
            few: "zastarele cene",
            many: "zastarelih cena",
          })}`}
        />
        <StatCard
          label="Aktivne sačuvane pretrage"
          value={String(activeSavedSearchCount)}
          note="Korisnici koji primaju obaveštenja o promenama"
        />
        <StatCard
          label="Neuspešni emailovi"
          value={String(failedEmails)}
          note="Proverite outbox i pokušajte ponovo slanje"
          highlight={failedEmails > 0}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {can(role, "reviews") ? (
          <section className="flex flex-col rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Osvrti</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              Moderacija osvrta i prijava
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Odobrite osvrte, rešite prijave korisnika, vratite odobreni osvrt na čekanje ili ga
              soft-obrišite. Verifikovani vlasnici i fotografije vidljivi su u listi.
            </p>
            <Link href="/admin/osvrti" className={`${primaryButtonClass} mt-5 self-start`}>
              Moderiraj osvrte
              <span aria-hidden>→</span>
            </Link>
          </section>
        ) : null}

        {can(role, "corrections") ? (
          <section className="flex flex-col rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
              Ispravke
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              Predlozi ispravki specifikacija
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Pregledajte predloge korisnika sa linkom ka izvoru i prihvatite ih (vrednost se odmah
              menja) ili odbijte uz zapis u reviziji.
            </p>
            <Link href="/admin/ispravke" className={`${primaryButtonClass} mt-5 self-start`}>
              Pregledaj ispravke
              <span aria-hidden>→</span>
            </Link>
          </section>
        ) : null}

        {can(role, "cars") ? (
          <section className="flex flex-col rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Vozila</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              Uređivanje vozila i kvarova
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Uredite modele, varijante i poznate kvarove, ili dodajte novo stvarno vozilo sa
              izvorom i datumom provere izvora.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/admin/vozila" className={secondaryButtonClass}>
                Sva vozila
              </Link>
              <Link href="/admin/vozila/novi" className={secondaryButtonClass}>
                + Novo vozilo
              </Link>
            </div>
          </section>
        ) : null}

        {can(role, "prices") ? (
          <section className="flex flex-col rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Cene</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              Ručni unos i CSV uvoz
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Unesite cenu ili uvezite CSV kroz čarobnjak sa mapiranjem kolona i pregledom pre
              uvoza. Svaka stvarna cena zahteva URL izvora, a promene automatski pokreću proveru
              sačuvanih pretraga.
            </p>
            <Link href="/admin/cene" className={`${primaryButtonClass} mt-5 self-start`}>
              Upravljaj cenama
              <span aria-hidden>→</span>
            </Link>
          </section>
        ) : null}

        {can(role, "outbox") ? (
          <section className="flex flex-col rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
              Obaveštenja
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              Email outbox i sačuvane pretrage
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Pogledajte poslate i neuspele emailove, ponovite slanje i ručno pokrenite proveru
              sačuvanih pretraga.
            </p>
            <Link href="/admin/obavestenja" className={`${secondaryButtonClass} mt-5 self-start`}>
              Otvori obaveštenja
            </Link>
          </section>
        ) : null}

        {can(role, "users") ? (
          <section className="flex flex-col rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Nalozi</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              Administratori i role
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Dodajte naloge sa rolama, deaktivirajte pristup i resetujte lozinku ili 2FA. Svoju
              lozinku i 2FA podesite na profilu.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/admin/nalozi" className={secondaryButtonClass}>
                Upravljaj nalozima
              </Link>
              <Link href="/admin/profil" className={secondaryButtonClass}>
                Moj profil
              </Link>
            </div>
          </section>
        ) : null}

        {can(role, "audit") ? (
          <section className="flex flex-col rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
              Revizija
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              Ko je šta menjao
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Kompletan trag administratorskih akcija: prijave, odluke, izmene podataka, cene,
              emailovi i nalozi.
            </p>
            <Link href="/admin/revizija" className={`${secondaryButtonClass} mt-5 self-start`}>
              Otvori reviziju
            </Link>
          </section>
        ) : null}
      </div>

      <section className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
              Privatna statistika
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              Pretrage u poslednjih 30 dana
            </h2>
          </div>
          <p className="max-w-md text-xs leading-5 text-muted">
            Beležimo samo izabrane filtere i broj rezultata — bez IP adresa, kolačića i ličnih
            podataka. Podaci pomažu da vidimo koji stilovi i filteri su najkorisniji.
          </p>
        </div>

        {searchLogs.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-paper/60 px-4 py-3 text-sm text-muted">
            Još nema zabeleženih pretraga u poslednjih 30 dana.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-4">
            <div className="rounded-2xl bg-paper/70 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Ukupno pretraga
              </p>
              <p className="mt-1.5 font-display text-3xl font-bold text-ink">{searchLogs.length}</p>
              <p className="mt-1 text-xs text-muted">
                {averageBudget !== null
                  ? `Prosečan budžet kada je unet: ${formatEur(averageBudget)}`
                  : "Budžet nije unosan u ovim pretragama."}
              </p>
            </div>
            <div className="rounded-2xl bg-paper/70 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Najčešći stilovi
              </p>
              <ul className="mt-2 space-y-1.5 text-xs">
                {topStyles.map(([style, count]) => (
                  <li key={style} className="flex items-center justify-between gap-3">
                    <span className="text-ink">{styleLabels[style as keyof typeof styleLabels] ?? style}</span>
                    <span className="font-semibold tabular-nums text-muted">{count}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-paper/70 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Najčešća goriva
              </p>
              {topFuels.length > 0 ? (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {topFuels.map(([fuel, count]) => (
                    <li key={fuel} className="flex items-center justify-between gap-3">
                      <span className="text-ink">{fuelLabel(fuel)}</span>
                      <span className="font-semibold tabular-nums text-muted">{count}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-muted">Nema filtera po gorivu.</p>
              )}
            </div>
            <div className="rounded-2xl bg-paper/70 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Najčešće karoserije
              </p>
              {topBodies.length > 0 ? (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {topBodies.map(([body, count]) => (
                    <li key={body} className="flex items-center justify-between gap-3">
                      <span className="text-ink">{bodyLabel(body)}</span>
                      <span className="font-semibold tabular-nums text-muted">{count}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-muted">Nema filtera po karoseriji.</p>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="rounded-2xl border border-[#e7c98f] bg-amber-soft/70 px-4 py-3.5 text-xs leading-5 text-ink/85">
        <strong className="font-semibold text-ink">DEMO i stvarni podaci:</strong> DEMO zapisi ostaju
        označeni kao DEMO kroz izmene; stvarni sadržaj nastaje kroz „Novo vozilo“, unos cena,
        korisničke osvrte i prihvaćene ispravke. Pre javnog lansiranja zamenite DEMO bazu čistom
        produkcijskom bazom i promenite razvojne lozinke.
      </div>
    </div>
  );
}
