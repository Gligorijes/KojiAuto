"use server";

import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import type { CorrectionField } from "@/lib/domain";
import { formText } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { buildVariantFromCorrection } from "@/lib/spec-corrections";

/** Applies a pending spec correction to the variant and records the new source/date. */
export async function approveSpecCorrectionAction(formData: FormData): Promise<void> {
  const session = await requirePermission("corrections");

  const id = formText(formData, "correctionId");
  if (!id) return;

  const correction = await prisma.specCorrection.findUnique({
    where: { id },
    include: {
      variant: {
        include: {
          carModel: { select: { make: true, model: true, generation: true } },
        },
      },
    },
  });
  if (!correction || correction.status !== "pending") return;

  const built = buildVariantFromCorrection(
    correction.variant,
    correction.field as CorrectionField,
    correction.proposedValue,
  );

  if (!built.success) {
    await prisma.specCorrection.update({
      where: { id: correction.id },
      data: { status: "rejected", reviewedAt: new Date(), reviewedBy: session.user.email },
    });
    await logAudit({
      actor: session.user,
      action: "correction.auto_reject",
      entityType: "spec_correction",
      entityId: correction.id,
      summary: `Predlog ispravke je automatski odbijen jer više nije validan: ${built.error}`,
      details: { error: built.error, variantId: correction.variantId },
    });
    revalidatePath("/", "layout");
    return;
  }

  const data = built.data;
  const now = new Date();

  await prisma.$transaction([
    prisma.variant.update({
      where: { id: correction.variantId },
      data: {
        engine: data.engine,
        hp: data.hp,
        weightKg: data.weightKg,
        zeroTo100Sec: data.zeroTo100Sec,
        consumptionL100km: data.consumptionL100km,
        safetyRating: data.safetyRating,
        equipment: data.equipment,
        sourceUrl: correction.sourceUrl,
        sourceCheckedAt: now,
      },
    }),
    prisma.specCorrection.update({
      where: { id: correction.id },
      data: { status: "approved", reviewedAt: now, reviewedBy: session.user.email },
    }),
  ]);

  await logAudit({
    actor: session.user,
    action: "correction.approve",
    entityType: "spec_correction",
    entityId: correction.id,
    summary: `Prihvaćena ispravka polja „${correction.field}“ za ${correction.variant.carModel.make} ${correction.variant.carModel.model} ${correction.variant.engine}: ${correction.currentValue} → ${correction.proposedValue}.`,
    details: {
      variantId: correction.variantId,
      field: correction.field,
      from: correction.currentValue,
      to: correction.proposedValue,
      sourceUrl: correction.sourceUrl,
    },
  });

  revalidatePath("/", "layout");
}

export async function rejectSpecCorrectionAction(formData: FormData): Promise<void> {
  const session = await requirePermission("corrections");

  const id = formText(formData, "correctionId");
  if (!id) return;

  const correction = await prisma.specCorrection.findUnique({
    where: { id },
    select: { id: true, status: true, field: true, variantId: true },
  });
  if (!correction || correction.status !== "pending") return;

  await prisma.specCorrection.update({
    where: { id: correction.id },
    data: { status: "rejected", reviewedAt: new Date(), reviewedBy: session.user.email },
  });

  await logAudit({
    actor: session.user,
    action: "correction.reject",
    entityType: "spec_correction",
    entityId: correction.id,
    summary: `Odbijen predlog ispravke polja „${correction.field}“ (varijanta ${correction.variantId}).`,
  });

  revalidatePath("/", "layout");
}
