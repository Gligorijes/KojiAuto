import type { Metadata } from "next";
import Link from "next/link";
import { DemoBadge } from "@/components/Badges";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { REVIEW_FORMS, formatDecimal, formatKm, plural } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { isPriceOutdated, summarizeOwnerRatings } from "@/lib/ranking";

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

export default async function AdminDashboardPage() {
  const now = new Date();
  const [modelCount, variantCount, pendingCount, approvedCount, prices, pendingReviews] =
    await Promise.all([
      prisma.carModel.count(),
      prisma.variant.count(),
      prisma.review.count({ where: { approved: false } }),
      prisma.review.count({ where: { approved: true } }),
      prisma.price.findMany({ select: { date: true, isDemo: true } }),
      prisma.review.findMany({
        where: { approved: false },
        orderBy: [{ createdAt: "desc" }],
        take: 3,
        include: {
          variant: {
            include: {
              carModel: { select: { make: true, model: true, generation: true } },
            },
          },
        },
      }),
    ]);

  const outdatedCount = prices.filter((price) => isPriceOutdated(price.date, now)).length;
  const realPriceCount = prices.filter((price) => !price.isDemo).length;

  return (
    <div className="space-y-7">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
          Administracija
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Pregled
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Na jednom mestu vidite stanje baze, moderirate osvrte, uređujete vozila i upravljate
          cenama. Sve izmene u admin panelu su stvarni podaci i ne dobijaju DEMO oznaku.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Modela u bazi"
          value={String(modelCount)}
          note={`${plural(variantCount, { one: "varijanta", few: "varijante", many: "varijanti" })} ukupno`}
        />
        <StatCard
          label="Osvrta na čekanju"
          value={String(pendingCount)}
          note={`${plural(approvedCount, REVIEW_FORMS)} odobreno i objavljeno`}
          highlight={pendingCount > 0}
        />
        <StatCard
          label="Cenovnih snimaka"
          value={String(prices.length)}
          note={`${plural(outdatedCount, {
            one: "zastarela cena",
            few: "zastarele cene",
            many: "zastarelih cena",
          })} (preko 30 dana)`}
        />
        <StatCard
          label="Stvarnih cena (admin)"
          value={String(realPriceCount)}
          note="Ručni unos i CSV uvoz — bez DEMO oznake"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="flex flex-col rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Osvrti</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
            Moderacija osvrta
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Odobrite korisničke osvrte pre objave, vratite odobreni osvrt na čekanje ili odbijte
            neprimeren sadržaj.
          </p>
          {pendingCount > 0 ? (
            <p className="mt-3 inline-flex w-fit rounded-full bg-amber-soft px-2.5 py-1 text-xs font-semibold text-ink ring-1 ring-[#e6c88f]">
              {plural(pendingCount, REVIEW_FORMS)} čeka odobrenje
            </p>
          ) : (
            <p className="mt-3 text-xs text-muted">Nema osvrta na čekanju.</p>
          )}
          <Link href="/admin/osvrti" className={`${primaryButtonClass} mt-5 self-start`}>
            Moderiraj osvrte
            <span aria-hidden>→</span>
          </Link>
        </section>

        <section className="flex flex-col rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Vozila</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
            Uređivanje vozila
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Izmenite specifikacije postojećih modela i varijanti ili dodajte novo vozilo sa punim
            izvorom podataka.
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

        <section className="flex flex-col rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Cene</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
            Ručni unos i CSV uvoz
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Unesite medijanu, minimum i maksimum cene za godište ili uvezite više cena odjednom iz
            CSV fajla. Svaka stvarna cena zahteva URL izvora.
          </p>
          <Link href="/admin/cene" className={`${primaryButtonClass} mt-5 self-start`}>
            Upravljaj cenama
            <span aria-hidden>→</span>
          </Link>
        </section>
      </div>

      {pendingReviews.length > 0 ? (
        <section className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
              Najnoviji osvrti na čekanju
            </h2>
            <Link href="/admin/osvrti" className="text-xs font-semibold text-moss hover:text-forest">
              Svi osvrti na čekanju →
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {pendingReviews.map((review) => {
              const summary = summarizeOwnerRatings([
                {
                  id: review.id,
                  author: review.author,
                  reliability: review.reliability,
                  runningCosts: review.runningCosts,
                  comfort: review.comfort,
                  performance: review.performance,
                  partsAvailability: review.partsAvailability,
                  text: review.text,
                  mileage: review.mileage,
                  monthsOwned: review.monthsOwned,
                  isDemo: review.isDemo,
                  createdAt: review.createdAt,
                },
              ]);
              return (
                <li
                  key={review.id}
                  className="rounded-2xl border border-line/80 bg-paper/45 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold text-ink">{review.author}</span>
                    {review.isDemo ? <DemoBadge /> : null}
                    <span className="text-muted">
                      · {review.variant.carModel.make} {review.variant.carModel.model}{" "}
                      {review.variant.engine} · {formatKm(review.mileage)} ·{" "}
                      {plural(review.monthsOwned, { one: "mesec", few: "meseca", many: "meseci" })}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-muted">{review.text}</p>
                  <p className="mt-1 text-xs text-muted">
                    Prosečna ocena: {formatDecimal(summary.overallAverage ?? 0)}/5
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div className="rounded-2xl border border-[#e7c98f] bg-amber-soft/70 px-4 py-3.5 text-xs leading-5 text-ink/85">
        <strong className="font-semibold text-ink">DEMO i stvarni podaci:</strong> DEMO modeli,
        varijante, kvarovi i cene ostaju označeni kao DEMO i ne mogu se pretvoriti u stvarne kroz
        izmene. Stvarni sadržaj nastaje kroz „Novo vozilo“, unos cena i odobrene korisničke osvrte.
        Pre javnog lansiranja zamenite DEMO bazu čistom produkcijskom bazom.
      </div>
    </div>
  );
}
