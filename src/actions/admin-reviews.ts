"use server";

import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import { appUrl, queueEmail } from "@/lib/email";
import { formText } from "@/lib/forms";
import { prisma } from "@/lib/prisma";

/** Approve a pending review or move an approved review back to pending. */
export async function setReviewApprovalAction(formData: FormData): Promise<void> {
  const session = await requirePermission("reviews");

  const reviewId = formText(formData, "reviewId");
  const decision = formText(formData, "decision");
  if (!reviewId || (decision !== "approve" && decision !== "pending")) return;

  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    include: {
      variant: {
        include: { carModel: { select: { make: true, model: true } } },
      },
    },
  });
  if (!review || review.deletedAt) return;

  const approved = decision === "approve";
  await prisma.review.update({ where: { id: review.id }, data: { approved } });

  await logAudit({
    actor: session.user,
    action: approved ? "review.approve" : "review.pending",
    entityType: "review",
    entityId: review.id,
    summary: `${approved ? "Odobren" : "Vraćen na čekanje"} osvrt ${review.author} za ${review.variant.carModel.make} ${review.variant.carModel.model} ${review.variant.engine}.`,
  });

  if (approved && review.email) {
    await queueEmail({
      to: review.email,
      kind: "review_approved",
      subject: "KojiAuto: vaš osvrt je odobren",
      text: [
        "Zdravo,",
        "",
        `Vaš osvrt za ${review.variant.carModel.make} ${review.variant.carModel.model} ${review.variant.engine} je odobren i objavljen.`,
        "",
        `Pogledajte ga na stranici automobila: ${appUrl()}/automobili/${review.variantId}`,
        "",
        "Hvala što pomažete drugim kupcima.",
        "KojiAuto — vodič za polovne automobile",
      ].join("\n"),
    });
  }

  revalidatePath("/", "layout");
}

/** Soft-delete a review (kept for audit/history) and resolve its reports. */
export async function deleteReviewAction(formData: FormData): Promise<void> {
  const session = await requirePermission("reviews");

  const reviewId = formText(formData, "reviewId");
  if (!reviewId) return;

  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    include: { variant: { include: { carModel: { select: { make: true, model: true } } } } },
  });
  if (!review || review.deletedAt) return;

  await prisma.$transaction([
    prisma.review.update({
      where: { id: review.id },
      data: { approved: false, deletedAt: new Date() },
    }),
    prisma.reviewReport.updateMany({
      where: { reviewId: review.id, resolved: false },
      data: { resolved: true },
    }),
  ]);

  await logAudit({
    actor: session.user,
    action: "review.delete",
    entityType: "review",
    entityId: review.id,
    summary: `Obrisan (soft delete) osvrt ${review.author} za ${review.variant.carModel.make} ${review.variant.carModel.model} ${review.variant.engine}.`,
    details: { author: review.author, text: review.text.slice(0, 300) },
  });

  revalidatePath("/", "layout");
}

/** Marks all unresolved reports for a review as resolved. */
export async function resolveReviewReportsAction(formData: FormData): Promise<void> {
  const session = await requirePermission("reviews");

  const reviewId = formText(formData, "reviewId");
  if (!reviewId) return;

  const result = await prisma.reviewReport.updateMany({
    where: { reviewId, resolved: false },
    data: { resolved: true },
  });
  if (result.count === 0) return;

  await logAudit({
    actor: session.user,
    action: "review.reports_resolved",
    entityType: "review",
    entityId: reviewId,
    summary: `Označeno ${result.count} prijava osvrta kao rešenih.`,
  });

  revalidatePath("/", "layout");
}
