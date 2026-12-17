"use server";

import { revalidatePath } from "next/cache";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { fieldErrorsFromZod, formNumber, formText, snapshotFormValues } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { reviewInputSchema } from "@/lib/validation";

const REVIEW_FIELDS = [
  "author",
  "reliability",
  "runningCosts",
  "comfort",
  "performance",
  "partsAvailability",
  "text",
  "mileage",
  "monthsOwned",
] as const;

export async function submitReviewAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const variantId = formText(formData, "variantId");
  const values = snapshotFormValues(formData, REVIEW_FIELDS);

  if (!variantId) {
    return errorState("Automobil nije prepoznat. Osvežite stranicu i pokušajte ponovo.", { values });
  }

  const parsed = reviewInputSchema.safeParse({
    author: formText(formData, "author"),
    reliability: formNumber(formData, "reliability"),
    runningCosts: formNumber(formData, "runningCosts"),
    comfort: formNumber(formData, "comfort"),
    performance: formNumber(formData, "performance"),
    partsAvailability: formNumber(formData, "partsAvailability"),
    text: formText(formData, "text"),
    mileage: formNumber(formData, "mileage"),
    monthsOwned: formNumber(formData, "monthsOwned"),
    approved: false,
    isDemo: false,
  });

  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    });
  }

  const variant = await prisma.variant.findUnique({
    where: { id: variantId },
    select: { id: true },
  });
  if (!variant) {
    return errorState("Automobil više ne postoji u bazi.", { values });
  }

  // Reviews are always stored as real, unapproved user content and wait for moderation.
  await prisma.review.create({
    data: {
      variantId: variant.id,
      author: parsed.data.author,
      reliability: parsed.data.reliability,
      runningCosts: parsed.data.runningCosts,
      comfort: parsed.data.comfort,
      performance: parsed.data.performance,
      partsAvailability: parsed.data.partsAvailability,
      text: parsed.data.text,
      mileage: parsed.data.mileage,
      monthsOwned: parsed.data.monthsOwned,
      approved: false,
      isDemo: false,
    },
  });

  revalidatePath("/", "layout");

  return successState(
    "Hvala! Vaš osvrt je poslat na moderaciju. Biće objavljen nakon što ga administrator odobri.",
  );
}
