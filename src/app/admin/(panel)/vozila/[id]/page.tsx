import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteKnownIssueAction, deleteVariantAction } from "@/actions/admin-cars";
import { CarModelForm } from "@/components/admin/CarModelForm";
import { KnownIssueForm } from "@/components/admin/KnownIssueForm";
import { VariantForm } from "@/components/admin/VariantForm";
import { DemoBadge } from "@/components/Badges";
import { dangerButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { requirePermission } from "@/lib/auth";
import type { Severity } from "@/lib/domain";
import { ISSUE_FORMS, REVIEW_FORMS, formatEur, plural } from "@/lib/format";
import { dateToInputValue, todayInputValue } from "@/lib/forms";
import { bodyLabel, fuelLabel, gearboxLabel, severityLabel } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

const SEVERITY_RANK: Record<Severity, number> = { low: 1, medium: 2, high: 3 };

function severityBadgeClass(severity: string): string {
  if (severity === "high") return "bg-[#fbe3d6] text-[#9a3412] ring-[#f2c3ad]";
  if (severity === "medium") return "bg-amber-soft text-ink ring-[#e6c88f]";
  return "bg-mint text-forest ring-[#b7d6c6]";
}

export const metadata: Metadata = {
  title: "Uređivanje vozila — administracija",
};

export default async function EditCarPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("cars");
  const { id } = await params;
  const car = await prisma.carModel.findUnique({
    where: { id },
    include: {
      variants: {
        orderBy: [{ hp: "asc" }, { engine: "asc" }],
        include: { _count: { select: { prices: true, reviews: true } } },
      },
      knownIssues: {
        include: { variant: { select: { engine: true } } },
      },
    },
  });
  if (!car) notFound();

  const issues = [...car.knownIssues].sort(
    (a, b) =>
      SEVERITY_RANK[b.severity as Severity] - SEVERITY_RANK[a.severity as Severity] ||
      b.estimatedRepairCostEur - a.estimatedRepairCostEur ||
      a.title.localeCompare(b.title, "sr-Latn"),
  );
  const today = todayInputValue(new Date());

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/admin/vozila"
          className="text-xs font-semibold text-moss transition-colors hover:text-forest"
        >
          ← Sva vozila
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
            Uređivanje vozila
          </p>
          {car.isDemo ? (
            <DemoBadge />
          ) : (
            <span className="rounded-full bg-mint px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-forest ring-1 ring-[#b7d6c6]">
              Stvarni podaci
            </span>
          )}
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {car.make} {car.model}{" "}
          <span className="font-normal text-muted">{car.generation}</span>
        </h1>
        <p className="mt-2 text-sm text-muted">
          Proizvodnja {car.productionFrom}–{car.productionTo}. ·{" "}
          {plural(car.variants.length, { one: "varijanta", few: "varijante", many: "varijanti" })}
        </p>
      </div>

      {car.isDemo ? (
        <div className="rounded-2xl border border-[#e7c98f] bg-amber-soft/70 px-4 py-3.5 text-xs leading-5 text-ink/85">
          <strong className="font-semibold text-ink">DEMO model:</strong> izmene modela i varijanti
          ostaju označene kao DEMO. DEMO model ne može da dobije nove varijante niti da se obriše
          njegova varijanta — za stvarne podatke kreirajte novo vozilo.
        </div>
      ) : (
        <div className="rounded-2xl border border-[#b7d6c6] bg-mint/50 px-4 py-3.5 text-xs leading-5 text-forest">
          <strong className="font-semibold">Stvarni podaci:</strong> model i svaka varijanta moraju
          imati URL izvora. Izmene se odmah vide u pretrazi, poređenju i na stranici automobila.
        </div>
      )}

      <section>
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Podaci o modelu
        </h2>
        <div className="mt-4">
          <CarModelForm
            mode="edit"
            carId={car.id}
            isDemo={car.isDemo}
            defaultSourceCheckedDate={today}
            initial={{
              make: car.make,
              model: car.model,
              generation: car.generation,
              productionFrom: car.productionFrom,
              productionTo: car.productionTo,
              sourceUrl: car.sourceUrl,
              sourceCheckedAt: car.sourceCheckedAt ? dateToInputValue(car.sourceCheckedAt) : null,
            }}
          />
        </div>
      </section>

      <section>
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
            Varijante ({car.variants.length})
          </h2>
          <p className="max-w-3xl text-sm leading-6 text-muted">
            Otvorite varijantu da biste izmenili motor, gorivo, snagu, menjač, karoseriju, masu,
            ubrzanje, potrošnju, bezbednost, opremu ili izvor. ID varijante koristi se za CSV uvoz
            cena.
          </p>
        </div>

        {car.variants.length > 0 ? (
          <div className="mt-4 space-y-3">
            {car.variants.map((variant) => (
              <details
                key={variant.id}
                className="group rounded-2xl border border-line bg-surface"
              >
                <summary className="flex cursor-pointer list-none flex-col gap-2 p-4 [&::-webkit-details-marker]:hidden sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{variant.engine}</span>
                      <span className="text-xs text-muted">
                        {fuelLabel(variant.fuel)} · {variant.hp} ks · {gearboxLabel(variant.gearbox)} ·{" "}
                        {bodyLabel(variant.body)}
                      </span>
                      {variant.isDemo ? <DemoBadge /> : null}
                    </div>
                    <p className="mt-1 break-all text-xs text-muted">
                      {plural(variant._count.prices, { one: "cena", few: "cene", many: "cena" })} ·{" "}
                      {plural(variant._count.reviews, REVIEW_FORMS)} · ID:{" "}
                      <code className="rounded bg-paper px-1 py-0.5 text-[11px] text-ink">
                        {variant.id}
                      </code>
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-moss group-open:hidden">
                    Izmeni varijantu ▾
                  </span>
                  <span className="hidden shrink-0 text-xs font-semibold text-muted group-open:inline">
                    Zatvori ▴
                  </span>
                </summary>

                <div className="border-t border-line/80 p-4 sm:p-5">
                  <VariantForm
                    mode="edit"
                    carModelId={car.id}
                    variantId={variant.id}
                    isDemo={variant.isDemo}
                    defaultSourceCheckedDate={today}
                    initial={{
                      engine: variant.engine,
                      fuel: variant.fuel,
                      gearbox: variant.gearbox,
                      body: variant.body,
                      hp: variant.hp,
                      weightKg: variant.weightKg,
                      zeroTo100Sec: variant.zeroTo100Sec,
                      consumptionL100km: variant.consumptionL100km,
                      safetyRating: variant.safetyRating,
                      equipment: variant.equipment,
                      sourceUrl: variant.sourceUrl,
                      sourceCheckedAt: variant.sourceCheckedAt
                        ? dateToInputValue(variant.sourceCheckedAt)
                        : null,
                    }}
                  />

                  {!car.isDemo && !variant.isDemo ? (
                    <div className="mt-5 flex flex-col gap-3 border-t border-line/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="max-w-xl text-xs leading-5 text-muted">
                        Brisanjem varijante trajno se brišu i sve njene cene i osvrti. Ova radnja
                        se ne može poništiti.
                      </p>
                      <form action={deleteVariantAction}>
                        <input type="hidden" name="variantId" value={variant.id} />
                        <button type="submit" className={dangerButtonClass}>
                          Obriši varijantu
                        </button>
                      </form>
                    </div>
                  ) : null}
                </div>
              </details>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-muted">
            Ovaj model još nema nijednu varijantu. Dodajte varijantu ispod da bi vozilo moglo da se
            rangira i prikazuje u pretrazi.
          </p>
        )}
      </section>

      <section>
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
            Poznati kvarovi ({issues.length})
          </h2>
          <p className="max-w-3xl text-sm leading-6 text-muted">
            Kvarovi za celu generaciju i za pojedinačne varijante ulaze u ocenu pouzdanosti i
            prikazuju se kao „Tipični kvarovi“ u rezultatima pretrage, poređenju i na stranici
            automobila. Svaki stvarni kvar mora imati URL izvora.
          </p>
        </div>

        {issues.length > 0 ? (
          <div className="mt-4 space-y-3">
            {issues.map((issue) => (
              <article
                key={issue.id}
                className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-ink">{issue.title}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${severityBadgeClass(issue.severity)}`}
                      >
                        {severityLabel(issue.severity)} rizik
                      </span>
                      {issue.isDemo ? <DemoBadge /> : null}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-muted">{issue.description}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span>
                        Procena popravke:{" "}
                        <strong className="font-semibold text-ink">
                          do {formatEur(issue.estimatedRepairCostEur)}
                        </strong>
                      </span>
                      <span>
                        {issue.variant
                          ? `Samo varijanta: ${issue.variant.engine}`
                          : "Cela generacija"}
                      </span>
                      {issue.mileageRange ? <span>Tipično: {issue.mileageRange}</span> : null}
                      {issue.isDemo ? (
                        <span>DEMO izvor (nije stvarna referenca)</span>
                      ) : (
                        <a
                          href={issue.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-moss underline decoration-moss/30 underline-offset-2 hover:text-forest"
                        >
                          Izvor ↗
                        </a>
                      )}
                    </p>
                  </div>

                  {!issue.isDemo && !car.isDemo ? (
                    <form action={deleteKnownIssueAction} className="shrink-0">
                      <input type="hidden" name="issueId" value={issue.id} />
                      <button type="submit" className={dangerButtonClass}>
                        Obriši kvar
                      </button>
                    </form>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-muted">
            {car.isDemo
              ? "Ovaj DEMO model nema poznate kvarove u DEMO setu."
              : "Još nema unetih poznatih kvarova za ovo vozilo."}
          </p>
        )}

        {car.isDemo ? (
          <p className="mt-4 rounded-2xl border border-line bg-surface px-5 py-4 text-xs leading-5 text-muted">
            DEMO kvarovi ostaju označeni kao DEMO i ne mogu se brisati. Stvarni poznati kvarovi se
            dodaju na stvarnim vozilima.
          </p>
        ) : (
          <div className="mt-4 rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <h3 className="font-display text-xl font-bold tracking-tight text-ink">
              Dodaj poznati kvar
            </h3>
            <p className="mt-1 text-xs leading-5 text-muted">
              Kvar se čuva kao stvaran podatak (bez DEMO oznake). Možete ga vezati za celu
              generaciju ili za jednu varijantu.
            </p>
            <div className="mt-4">
              <KnownIssueForm
                carModelId={car.id}
                defaultSourceCheckedDate={today}
                variants={car.variants.map((variant) => ({
                  id: variant.id,
                  label: `${variant.engine} (${fuelLabel(variant.fuel)}, ${variant.hp} ks, ${gearboxLabel(variant.gearbox)})`,
                }))}
              />
            </div>
          </div>
        )}
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Dodaj varijantu
        </h2>
        {car.isDemo ? (
          <p className="mt-4 rounded-2xl border border-line bg-surface px-5 py-4 text-sm leading-6 text-muted">
            DEMO model ne može da dobije stvarne varijante, jer bi se tako pomešali izmišljeni i
            stvarni podaci. Ako želite stvarne podatke, kreirajte novo vozilo kroz{" "}
            <Link href="/admin/vozila/novi" className="font-semibold text-moss hover:text-forest">
              Novo vozilo
            </Link>
            .
          </p>
        ) : (
          <div className="mt-4 rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <p className="text-xs leading-5 text-muted">
              Nova varijanta se čuva kao stvarni podatak i zahteva URL izvora specifikacije.
            </p>
            <div className="mt-4">
              <VariantForm mode="create" carModelId={car.id} defaultSourceCheckedDate={today} />
            </div>
          </div>
        )}
      </section>

      <div>
        <Link href="/admin/vozila" className={secondaryButtonClass}>
          ← Sva vozila
        </Link>
      </div>
    </div>
  );
}
