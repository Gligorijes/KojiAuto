import type { Metadata } from "next";
import Link from "next/link";
import {
  approveSpecCorrectionAction,
  rejectSpecCorrectionAction,
} from "@/actions/admin-corrections";
import {
  dangerButtonClass,
  successButtonClass,
} from "@/components/form/styles";
import { requirePermission } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { correctionFieldLabel } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Ispravke podataka — administracija",
};

type PageSearchParams = { poruka?: string | string[] };

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const correctionInclude = {
  variant: {
    include: {
      carModel: { select: { make: true, model: true, generation: true } },
    },
  },
} as const;

export default async function AdminCorrectionsPage({
  searchParams,
}: {
  searchParams: Promise<PageSearchParams>;
}) {
  await requirePermission("corrections");
  const raw = await searchParams;
  const messageKey = firstParam(raw.poruka);

  const [pending, reviewed] = await Promise.all([
    prisma.specCorrection.findMany({
      where: { status: "pending" },
      orderBy: [{ createdAt: "desc" }],
      include: correctionInclude,
    }),
    prisma.specCorrection.findMany({
      where: { status: { in: ["approved", "rejected"] } },
      orderBy: [{ reviewedAt: "desc" }],
      take: 30,
      include: correctionInclude,
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
          Administracija
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Predlozi ispravki podataka
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Korisnici predlažu ispravke specifikacija sa linkom ka izvoru. Prihvatanjem predloga
          vrednost se odmah menja u varijanti, a URL izvora i datum provere se ažuriraju. Svaka
          odluka se beleži u reviziji.
        </p>
      </div>

      {messageKey === "prihvaceno" ? (
        <div role="status" className="rounded-2xl border border-[#b7d6c6] bg-mint/70 px-4 py-3 text-sm font-semibold text-forest">
          Predlog je prihvaćen i specifikacija je ažurirana.
        </div>
      ) : messageKey === "odbijeno" ? (
        <div role="status" className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink">
          Predlog je odbijen.
        </div>
      ) : null}

      <section>
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Na čekanju ({pending.length})
        </h2>
        {pending.length > 0 ? (
          <div className="mt-4 space-y-3">
            {pending.map((correction) => (
              <article
                key={correction.id}
                className="rounded-[24px] border border-line bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-moss">
                      {correction.variant.carModel.make} {correction.variant.carModel.model}{" "}
                      {correction.variant.carModel.generation} · {correction.variant.engine}
                    </p>
                    <h3 className="mt-1 font-display text-xl font-bold text-ink">
                      {correctionFieldLabel(correction.field)}
                    </h3>
                  </div>
                  <span className="rounded-full bg-amber-soft px-2.5 py-1 text-[11px] font-semibold text-ink ring-1 ring-[#e6c88f]">
                    Poslato {formatDate(correction.createdAt)}
                  </span>
                </div>

                <div className="mt-3 grid gap-2 rounded-2xl bg-paper/60 p-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Trenutno
                    </p>
                    <p className="mt-1 break-words text-ink/80">{correction.currentValue || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-moss">
                      Predlog
                    </p>
                    <p className="mt-1 break-words font-semibold text-ink">
                      {correction.proposedValue}
                    </p>
                  </div>
                </div>

                {correction.note ? (
                  <p className="mt-3 text-sm leading-6 text-muted">
                    <span className="font-semibold text-ink">Napomena:</span> {correction.note}
                  </p>
                ) : null}
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <a
                    href={correction.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-moss underline decoration-moss/30 underline-offset-2 hover:text-forest"
                  >
                    Izvor predloga ↗
                  </a>
                  {correction.email ? <span>Podnosilac: {correction.email}</span> : null}
                  <Link
                    href={`/automobili/${correction.variantId}`}
                    className="font-semibold text-moss hover:text-forest"
                  >
                    Otvori automobil →
                  </Link>
                </p>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-line/70 pt-4">
                  <form action={approveSpecCorrectionAction}>
                    <input type="hidden" name="correctionId" value={correction.id} />
                    <button type="submit" className={successButtonClass}>
                      Prihvati i primeni
                    </button>
                  </form>
                  <form action={rejectSpecCorrectionAction}>
                    <input type="hidden" name="correctionId" value={correction.id} />
                    <button type="submit" className={dangerButtonClass}>
                      Odbij predlog
                    </button>
                  </form>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-muted">
            Trenutno nema predloga ispravki na čekanju.
          </p>
        )}
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Završene odluke (poslednjih {reviewed.length})
        </h2>
        {reviewed.length > 0 ? (
          <div className="mt-4 space-y-2">
            {reviewed.map((correction) => (
              <article
                key={correction.id}
                className="rounded-2xl border border-line bg-surface p-4 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                      correction.status === "approved"
                        ? "bg-mint text-forest ring-[#b7d6c6]"
                        : "bg-[#fbe3d6] text-[#9a3412] ring-[#f2c3ad]"
                    }`}
                  >
                    {correction.status === "approved" ? "Prihvaćeno" : "Odbijeno"}
                  </span>
                  <span className="text-xs text-muted">
                    {correction.variant.carModel.make} {correction.variant.carModel.model}{" "}
                    {correction.variant.engine} · {correctionFieldLabel(correction.field)} ·{" "}
                    {correction.reviewedAt ? formatDate(correction.reviewedAt) : ""}
                    {correction.reviewedBy ? ` · ${correction.reviewedBy}` : ""}
                  </span>
                </div>
                <p className="mt-1.5 break-words text-xs leading-5 text-muted">
                  {correction.currentValue || "—"} →{" "}
                  <span className="font-semibold text-ink">{correction.proposedValue}</span>
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-muted">
            Još nema završenih odluka.
          </p>
        )}
      </section>
    </div>
  );
}
