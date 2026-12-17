import type { Metadata } from "next";
import Link from "next/link";
import { deleteReviewAction, setReviewApprovalAction } from "@/actions/admin-reviews";
import { DemoBadge } from "@/components/Badges";
import {
  dangerButtonClass,
  secondaryButtonClass,
  successButtonClass,
} from "@/components/form/styles";
import { RATING_KEYS, type RatingKey } from "@/lib/domain";
import { formatDate, formatKm, plural } from "@/lib/format";
import { ratingLabels } from "@/lib/labels";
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
  variant: {
    id: string;
    engine: string;
    fuel: string;
    carModel: {
      make: string;
      model: string;
      generation: string;
      isDemo: boolean;
    };
  };
};

const reviewInclude = {
  variant: {
    include: {
      carModel: {
        select: { make: true, model: true, generation: true, isDemo: true },
      },
    },
  },
} as const;

function ReviewCard({ review, approved }: { review: ModeratedReview; approved: boolean }) {
  const overall =
    RATING_KEYS.reduce((sum, key) => sum + review[key], 0) / RATING_KEYS.length;

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-ink">{review.author}</p>
            {review.isDemo ? <DemoBadge /> : null}
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                approved
                  ? "bg-mint text-forest ring-[#b7d6c6]"
                  : "bg-amber-soft text-ink ring-[#e6c88f]"
              }`}
            >
              {approved ? "Odobren" : "Na čekanju"}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            {review.variant.carModel.make} {review.variant.carModel.model}{" "}
            {review.variant.engine} · {formatKm(review.mileage)} ·{" "}
            {plural(review.monthsOwned, { one: "mesec", few: "meseca", many: "meseci" })} u
            vlasništvu · poslat {formatDate(review.createdAt)}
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
            {approved ? "Obriši trajno" : "Odbij i obriši"}
          </button>
        </form>
      </div>
    </article>
  );
}

export default async function AdminReviewsPage() {
  const [pending, approved, pendingCount, approvedCount] = await Promise.all([
    prisma.review.findMany({
      where: { approved: false },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: reviewInclude,
    }),
    prisma.review.findMany({
      where: { approved: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: reviewInclude,
      take: 80,
    }),
    prisma.review.count({ where: { approved: false } }),
    prisma.review.count({ where: { approved: true } }),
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
          vlasnika i komfora, a osvrti sa DEMO oznakom ostaju jasno označeni kao izmišljeni primeri.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-amber-soft px-3 py-1 font-semibold text-ink ring-1 ring-[#e6c88f]">
            Na čekanju: {pendingCount}
          </span>
          <span className="rounded-full bg-mint px-3 py-1 font-semibold text-forest ring-1 ring-[#b7d6c6]">
            Odobreno: {approvedCount}
          </span>
        </div>
      </div>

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
