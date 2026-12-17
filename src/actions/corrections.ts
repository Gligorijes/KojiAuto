"use server";

import { errorState, successState, type ActionState } from "@/lib/action-state";
import { fieldErrorsFromZod, formText, snapshotFormValues } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { buildVariantFromCorrection, currentCorrectionValue } from "@/lib/spec-corrections";
import { specCorrectionInputSchema } from "@/lib/validation";

const CORRECTION_FIELDS = ["field", "proposedValue", "sourceUrl", "note", "email"] as const;

/** Public suggestion for correcting a variant spec. Stored as pending until an editor approves it. */
export async function submitSpecCorrectionAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const variantId = formText(formData, "variantId");
  const values = snapshotFormValues(formData, CORRECTION_FIELDS);
  const emailRaw = formText(formData, "email");
  const noteRaw = formText(formData, "note");

  const parsed = specCorrectionInputSchema.safeParse({
    field: formText(formData, "field"),
    proposedValue: formText(formData, "proposedValue"),
    sourceUrl: formText(formData, "sourceUrl"),
    ...(noteRaw ? { note: noteRaw } : {}),
    ...(emailRaw ? { email: emailRaw } : {}),
  });

  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    });
  }

  const variant = await prisma.variant.findUnique({ where: { id: variantId } });
  if (!variant) {
    return errorState("Automobil više ne postoji u bazi.", { values });
  }

  const currentValue = currentCorrectionValue(variant, parsed.data.field);
  if (currentValue.trim() === parsed.data.proposedValue.trim()) {
    return errorState("Predložena vrednost je ista kao trenutna vrednost.", {
      fieldErrors: { proposedValue: "Unesite drugačiju vrednost od trenutne." },
      values,
    });
  }

  const built = buildVariantFromCorrection(variant, parsed.data.field, parsed.data.proposedValue);
  if (!built.success) {
    return errorState("Predložena vrednost nije ispravna.", {
      fieldErrors: { proposedValue: built.error },
      values,
    });
  }

  await prisma.specCorrection.create({
    data: {
      variantId: variant.id,
      field: parsed.data.field,
      currentValue,
      proposedValue: parsed.data.proposedValue,
      sourceUrl: parsed.data.sourceUrl,
      note: parsed.data.note ?? null,
      email: parsed.data.email?.toLowerCase() ?? null,
    },
  });

  return successState(
    "Predlog ispravke je poslat administratoru na proveru. Hvala što pomažete da podaci budu tačniji!",
  );
}
