import type { Metadata } from "next";
import Link from "next/link";
import { DemoBadge } from "@/components/Badges";
import { CarIllustration } from "@/components/CarIllustration";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { ISSUE_FORMS, REVIEW_FORMS, plural } from "@/lib/format";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Vozila — administracija",
};

export default async function AdminCarsPage() {
  await requirePermission("cars");

  const cars = await prisma.carModel.findMany({
    include: {
      _count: { select: { variants: true, knownIssues: true } },
      variants: {
        select: { body: true, _count: { select: { prices: true, reviews: true } } },
      },
    },
  });

  cars.sort(
    (a, b) =>
      a.make.localeCompare(b.make, "sr-Latn") ||
      a.model.localeCompare(b.model, "sr-Latn") ||
      a.generation.localeCompare(b.generation, "sr-Latn"),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
            Administracija
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Vozila
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Uredite modele i varijante ili dodajte novo vozilo. DEMO zapisi ostaju označeni kao
            DEMO, a stvarni podaci moraju imati URL izvora.
          </p>
        </div>
        <Link href="/admin/vozila/novi" className={`${primaryButtonClass} shrink-0 self-start`}>
          + Novo vozilo
        </Link>
      </div>

      <div className="rounded-2xl border border-[#e7c98f] bg-amber-soft/70 px-4 py-3.5 text-xs leading-5 text-ink/85">
        <strong className="font-semibold text-ink">Kako rade DEMO modeli:</strong> možete menjati
        njihove specifikacije, ali oznaka DEMO ostaje. Stvarni automobili se dodaju kroz „Novo
        vozilo“ i tada dobijaju stvarne varijante, cene i osvrte bez DEMO oznake.
      </div>

      <div className="grid gap-4">
        {cars.map((car) => {
          const priceCount = car.variants.reduce((sum, variant) => sum + variant._count.prices, 0);
          const reviewCount = car.variants.reduce((sum, variant) => sum + variant._count.reviews, 0);

          return (
            <article
              key={car.id}
              className="flex flex-col gap-4 rounded-[24px] border border-line bg-surface p-5 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="flex min-w-0 items-start gap-4">
                <div className="aspect-[2/1] w-24 shrink-0 overflow-hidden rounded-2xl border border-line bg-paper sm:w-28">
                  <CarIllustration
                    make={car.make}
                    model={car.model}
                    body={car.variants[0]?.body ?? "hatchback"}
                    className="block h-full w-full"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-bold leading-tight text-ink">
                      {car.make} {car.model}{" "}
                      <span className="font-normal text-muted">{car.generation}</span>
                    </h2>
                    {car.isDemo ? (
                      <DemoBadge />
                    ) : (
                      <span className="rounded-full bg-mint px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-forest ring-1 ring-[#b7d6c6]">
                        Stvarni podaci
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Proizvodnja {car.productionFrom}–{car.productionTo}. ·{" "}
                    {plural(car._count.variants, { one: "varijanta", few: "varijante", many: "varijanti" })}{" "}
                    · {plural(priceCount, { one: "cena", few: "cene", many: "cena" })} ·{" "}
                    {plural(reviewCount, REVIEW_FORMS)} ·{" "}
                    {plural(car._count.knownIssues, ISSUE_FORMS)}
                  </p>
                </div>
              </div>
              <Link
                href={`/admin/vozila/${car.id}`}
                className={`${secondaryButtonClass} shrink-0 self-start`}
              >
                Izmeni vozilo
                <span aria-hidden>→</span>
              </Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
