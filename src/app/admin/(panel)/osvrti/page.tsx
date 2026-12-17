import type { Metadata } from "next";
import Link from "next/link";
import {
  deleteReviewAction,
  resolveReviewReportsAction,
  setReviewApprovalAction,
} from "@/actions/admin-reviews";
import { DemoBadge } from "@/components/Badges";
import {
  dangerButtonClass,
  secondaryButtonClass,
  successButtonClass,
} from "@/components/form/styles";
import { requirePermission } from "@/lib/auth";
import { RATING_KEYS, type RatingKey } from "@/lib/domain";
import { formatDate, formatEur, formatKm, plural } from "@/lib/format";
import { ratingLabels, reportReasonLabel } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Osvrti — administracija",
};

type ModeratedReview = {
  id: string;
  author: string;
  reliability: number;
  runningCosts: number;
  comfort: number;
  performance: number;
  partsAvailability: number;
  text: string;
  mileage: number;
  monthsOwned: number;
  isDemo: boolean;
  createdAt: Date;
  email: string | null;
  verifiedOwner: boolean;
  repairDescription: string | null;
  repairCostEur: number | null;
  photoPath: string | null;
  _count: { helpfulVotes: number };
  reports: Array<{ id: string; reason: string; note: string | null; resolved: boolean; createdAt: Date }>;
  variant: {
    id: string;
    engine: string;
    carModel: {
      make: string;
      model: string;
      generation: string;
      isDemo: boolean;
    };
  };
};

const reviewInclude = {
  _count: { select: { helpfulVotes: true } },
  reports: { orderBy: [{ createdAt: "desc" as const }], take: 10 },
  variant: {
    include: {
      carModel: {
        select: { make: true, model: true, generation: true, isDemo: true },
      },
    },
  },
};

function ReviewCard({ review, approved }: { review: ModeratedReview; approved: boolean }) {
  const overall =
    RATING_KEYS.reduce((sum, key) => sum + review[key], 0) / RATING_KEYS.length;
  const unresolvedReports = review.reports.filter((report) => !report.resolved);

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-ink">{review.author}</p>
            {review.isDemo ? <DemoBadge /> : null}
            {review.verifiedOwner ? (
              <span className="rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-semibold text-forest ring-1 ring-[#b7d6c6]">
                ✓ Verifikovan vlasnik
              </span>
            ) : null}
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                approved
                  ? "bg-mint text-forest ring-[#b7d6c6]"
                  : "bg-amber-soft text-ink ring-[#e6c88f]"
              }`}
            >
              {approved ? "Odobren" : "Na čekanju"}
            </span>
            {unresolvedReports.length > 0 ? (
              <span className="rounded-full bg-[#fbe3d6] px-2.5 py-0.5 text-[11px] font-semibold text-[#9a3412] ring-1 ring-[#f2c3ad]">
                {plural(unresolvedReports.length, { one: "prijava", few: "prijave", many: "prijava" })}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-muted">
            {review.variant.carModel.make} {review.variant.carModel.model}{" "}
            {review.variant.engine} · {formatKm(review.mileage)} ·{" "}
            {plural(review.monthsOwned, { one: "mesec", few: "meseca", many: "meseci" })} u
            vlasništvu · poslat {formatDate(review.createdAt)}
            {review.email ? ` · email: ${review.email}` : ""}
          </p>
        </div>
        <Link
          href={`/automobili/${review.variant.id}`}
          className="text-xs font-semibold text-moss transition-colors hover:text-forest"
        >
          Otvori automobil →
        </Link>
      </div>

      <p className="mt-3 whitespace-pre-line rounded-2xl bg-paper/55 px-4 py-3 text-sm leading-6 text-ink/85">
        {review.text}
      </p>

      {review.photoPath ? (
        <div className="mt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={review.photoPath}
            alt={`Fotografija iz osvrta (${review.author})`}
            className="max-h-56 rounded-2xl border border-line object-cover"
          />
        </div>
      ) : null}

      {review.repairDescription || review.repairCostEur != null ? (
        <p className="mt-3 rounded-2xl border border-line/80 bg-paper/45 px-4 py-2.5 text-xs leading-5 text-muted">
          <span className="font-semibold text-ink">Popravka:</span>{" "}
          {review.repairDescription ?? "—"}
          {review.repairCostEur != null ? ` · Trošak: ${formatEur(review.repairCostEur)}` : ""}
        </p>
      ) : null}

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-6">
        <div>
          <dt className="text-muted">Prosek</dt>
          <dd className="mt-0.5 font-semibold text-ink">{overall.toFixed(1).replace(".", ",")}/5</dd>
        </div>
        {RATING_KEYS.map((key: RatingKey) => (
          <div key={key}>
            <dt className="text-muted">{ratingLabels[key]}</dt>
            <dd className="mt-0.5 font-semibold text-ink">{review[key]}/5</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted">Korisno glasova: {review._count.helpfulVotes}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/70 pt-4">
        {approved ? (
          <form action={setReviewApprovalAction}>
            <input type="hidden" name="reviewId" value={review.id} />
            <input type="hidden" name="decision" value="pending" />
            <button type="submit" className={`${secondaryButtonClass} px-4 py-2 text-xs`}>
              Vrati na čekanje
            </button>
          </form>
        ) : (
          <form action={setReviewApprovalAction}>
            <input type="hidden" name="reviewId" value={review.id} />
            <input type="hidden" name="decision" value="approve" />
            <button type="submit" className={successButtonClass}>
              Odobri i objavi
            </button>
          </form>
        )}
        <form action={deleteReviewAction}>
          <input type="hidden" name="reviewId" value={review.id} />
          <button type="submit" className={dangerButtonClass}>
            {approved ? "Obriši (soft delete)" : "Odbij i obriši"}
          </button>
        </form>
      </div>
    </article>
  );
}

export default async function AdminReviewsPage() {
  await requirePermission("reviews");

  const [pending, approved, pendingCount, approvedCount, openReports] = await Promise.all([
    prisma.review.findMany({
      where: { approved: false, deletedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: reviewInclude,
    }),
    prisma.review.findMany({
      where: { approved: true, deletedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: reviewInclude,
      take: 80,
    }),
    prisma.review.count({ where: { approved: false, deletedAt: null } }),
    prisma.review.count({ where: { approved: true, deletedAt: null } }),
    prisma.reviewReport.findMany({
      where: { resolved: false, review: { deletedAt: null } },
      orderBy: [{ createdAt: "desc" }],
      take: 40,
      include: {
        review: {
          select: {
            id: true,
            author: true,
            text: true,
            approved: true,
            variant: {
              select: {
                id: true,
                engine: true,
                carModel: { select: { make: true, model: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
          Administracija
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Moderacija osvrta
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Korisnički osvrti se ne prikazuju dok ih ne odobrite. Odobreni osvrti ulaze u ocenu
          vlasnika i komfora. Brisanje je soft delete — osvrt se sklanja sa sajta, ali ostaje u bazi
          i reviziji. DEMO osvrti zadržavaju DEMO oznaku.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-amber-soft px-3 py-1 font-semibold text-ink ring-1 ring-[#e6c88f]">
            Na čekanju: {pendingCount}
          </span>
          <span className="rounded-full bg-mint px-3 py-1 font-semibold text-forest ring-1 ring-[#b7d6c6]">
            Odobreno: {approvedCount}
          </span>
          <span
            className={`rounded-full px-3 py-1 font-semibold ring-1 ${
              openReports.length > 0
                ? "bg-[#fbe3d6] text-[#9a3412] ring-[#f2c3ad]"
                : "bg-paper text-muted ring-line"
            }`}
          >
            Otvorene prijave: {openReports.length}
          </span>
        </div>
      </div>

      {openReports.length > 0 ? (
        <section>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
            Prijave osvrta ({openReports.length})
          </h2>
          <div className="mt-4 space-y-3">
            {openReports.map((report) => (
              <article
                key={report.id}
                className="rounded-2xl border border-[#efc1ad] bg-[#fdf6f2] p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Razlog: {reportReasonLabel(report.reason)} ·{" "}
                      <span className="font-normal text-muted">
                        {report.review.variant.carModel.make} {report.review.variant.carModel.model}{" "}
                        {report.review.variant.engine}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Osvrt autora {report.review.author} · prijavljeno{" "}
                      {formatDate(report.createdAt)} ·{" "}
                      {report.review.approved ? "osvrt je odobren" : "osvrt još nije odobren"}
                    </p>
                  </div>
                  <Link
                    href={`/automobili/${report.review.variant.id}`}
                    className="text-xs font-semibold text-moss hover:text-forest"
                  >
                    Otvori automobil →
                  </Link>
                </div>
                {report.note ? (
                  <p className="mt-2 text-sm leading-6 text-ink/85">
                    <span className="font-semibold">Napomena prijavioca:</span> {report.note}
                  </p>
                ) : null}
                <p className="mt-2 line-clamp-3 rounded-xl bg-white/60 px-3 py-2 text-xs leading-5 text-muted">
                  „{report.review.text}“
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <form action={resolveReviewReportsAction}>
                    <input type="hidden" name="reviewId" value={report.review.id} />
                    <button type="submit" className={successButtonClass}>
                      Označi prijave kao rešene
                    </button>
                  </form>
                  <form action={deleteReviewAction}>
                    <input type="hidden" name="reviewId" value={report.review.id} />
                    <button type="submit" className={dangerButtonClass}>
                      Obriši osvrt (soft delete)
                    </button>
                  </form>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Na čekanju ({pending.length})
        </h2>
        {pending.length > 0 ? (
          <div className="mt-4 space-y-3">
            {pending.map((review) => (
              <ReviewCard key={review.id} review={review} approved={false} />
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-muted">
            Trenutno nema osvrta koji čekaju odobrenje.
          </p>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
            Odobreni osvrti ({approved.length}
            {approvedCount > approved.length ? ` od ${approvedCount}` : ""})
          </h2>
          <p className="text-xs text-muted">Prikazano najnovijih {approved.length}</p>
        </div>
        {approved.length > 0 ? (
          <div className="mt-4 space-y-3">
            {approved.map((review) => (
              <ReviewCard key={review.id} review={review} approved />
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-muted">
            Još nema odobrenih osvrta.
          </p>
        )}
      </section>
    </div>
  );
}
