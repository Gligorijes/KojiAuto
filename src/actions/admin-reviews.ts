"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { formText } from "@/lib/forms";
import { prisma } from "@/lib/prisma";

/** Approve a pending review or move an approved review back to pending. */
export async function setReviewApprovalAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const reviewId = formText(formData, "reviewId");
  const decision = formText(formData, "decision");
  if (!reviewId || (decision !== "approve" && decision !== "pending")) return;

  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    select: { id: true },
  });
  if (!review) return;

  await prisma.review.update({
    where: { id: review.id },
    data: { approved: decision === "approve" },
  });

  revalidatePath("/", "layout");
}

/** Permanently delete a review (used for rejecting spam/abusive content). */
export async function deleteReviewAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const reviewId = formText(formData, "reviewId");
  if (!reviewId) return;

  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    select: { id: true },
  });
  if (!review) return;

  await prisma.review.delete({ where: { id: review.id } });
  revalidatePath("/", "layout");
}
