"use server";

import { cookies } from "next/headers";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import {
  newVoterToken,
  VOTER_COOKIE_NAME,
  VOTER_COOKIE_TTL_SECONDS,
  voterKeyFromToken,
} from "@/lib/auth-token";
import { fieldErrorsFromZod, formText } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { reviewReportSchema } from "@/lib/validation";

export type HelpfulVoteResult = {
  ok: boolean;
  count: number;
  alreadyVoted: boolean;
};

/** Adds one anonymous helpful vote per browser (HttpOnly voter cookie + DB unique constraint). */
export async function voteHelpfulAction(reviewId: string): Promise<HelpfulVoteResult> {
  if (!reviewId) return { ok: false, count: 0, alreadyVoted: false };

  const review = await prisma.review.findFirst({
    where: { id: reviewId, approved: true, deletedAt: null },
    select: { id: true },
  });
  if (!review) return { ok: false, count: 0, alreadyVoted: false };

  const store = await cookies();
  let token = store.get(VOTER_COOKIE_NAME)?.value;
  if (!token || !/^[a-f0-9]{32,}$/i.test(token)) {
    token = newVoterToken();
    store.set(VOTER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: VOTER_COOKIE_TTL_SECONDS,
    });
  }

  const voterKey = voterKeyFromToken(token);
  let alreadyVoted = false;
  try {
    await prisma.helpfulVote.create({ data: { reviewId: review.id, voterKey } });
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: unknown }).code
        : undefined;
    if (code === "P2002") alreadyVoted = true;
    else throw error;
  }

  const count = await prisma.helpfulVote.count({ where: { reviewId: review.id } });
  return { ok: true, count, alreadyVoted };
}

/** Reports an approved review for moderation (spam, abuse, fake info, copied text). */
export async function reportReviewAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const reviewId = formText(formData, "reviewId");
  const reasonRaw = formText(formData, "reason");
  const noteRaw = formText(formData, "note");

  const parsed = reviewReportSchema.safeParse({
    reason: reasonRaw,
    ...(noteRaw ? { note: noteRaw } : {}),
  });
  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: fieldErrorsFromZod(parsed.error),
    });
  }

  const review = await prisma.review.findFirst({
    where: { id: reviewId, approved: true, deletedAt: null },
    select: { id: true },
  });
  if (!review) {
    return errorState("Osvrt više nije dostupan za prijavu.");
  }

  const duplicate = await prisma.reviewReport.findFirst({
    where: {
      reviewId: review.id,
      resolved: false,
      reason: parsed.data.reason,
      note: parsed.data.note ?? null,
    },
    select: { id: true },
  });
  if (!duplicate) {
    await prisma.reviewReport.create({
      data: {
        reviewId: review.id,
        reason: parsed.data.reason,
        note: parsed.data.note ?? null,
      },
    });
  }

  return successState(
    "Prijava je poslana administratoru. Hvala što pomažete da osvrti ostanu korisni i tačni.",
  );
}
