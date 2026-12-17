"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { requireAdmin } from "@/lib/auth";
import { fieldErrorsFromZod, formNumber, formText, snapshotFormValues } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { carModelInputSchema, knownIssueInputSchema, variantInputSchema } from "@/lib/validation";

const CAR_FIELDS = ["make", "model", "generation", "productionFrom", "productionTo", "sourceUrl"] as const;

const VARIANT_FIELDS = [
  "engine",
  "fuel",
  "hp",
  "gearbox",
  "body",
  "weightKg",
  "zeroTo100Sec",
  "consumptionL100km",
  "safetyRating",
  "equipment",
  "sourceUrl",
] as const;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function revalidateCatalog(): void {
  revalidatePath("/", "layout");
}

export async function createCarModelAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const values = snapshotFormValues(formData, CAR_FIELDS);
  const sourceUrl = formText(formData, "sourceUrl");
  const parsed = carModelInputSchema.safeParse({
    make: formText(formData, "make"),
    model: formText(formData, "model"),
    generation: formText(formData, "generation"),
    productionFrom: formNumber(formData, "productionFrom"),
    productionTo: formNumber(formData, "productionTo"),
    isDemo: false,
    ...(sourceUrl ? { sourceUrl } : {}),
  });

  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    });
  }

  let createdId: string;
  try {
    const created = await prisma.carModel.create({
      data: {
        make: parsed.data.make,
        model: parsed.data.model,
        generation: parsed.data.generation,
        productionFrom: parsed.data.productionFrom,
        productionTo: parsed.data.productionTo,
        isDemo: false,
        sourceUrl: parsed.data.sourceUrl ?? null,
      },
      select: { id: true },
    });
    createdId = created.id;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorState("Model sa istom markom, modelom i generacijom već postoji.", {
        fieldErrors: { generation: "Ovaj model i generacija već postoje u bazi." },
        values,
      });
    }
    throw error;
  }

  revalidateCatalog();
  redirect(`/admin/vozila/${createdId}`);
}

export async function updateCarModelAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const id = formText(formData, "id");
  const values = snapshotFormValues(formData, CAR_FIELDS);
  const existing = await prisma.carModel.findUnique({ where: { id } });
  if (!existing) {
    return errorState("Vozilo više ne postoji u bazi.", { values });
  }

  const sourceUrl = formText(formData, "sourceUrl");
  const parsed = carModelInputSchema.safeParse({
    make: formText(formData, "make"),
    model: formText(formData, "model"),
    generation: formText(formData, "generation"),
    productionFrom: formNumber(formData, "productionFrom"),
    productionTo: formNumber(formData, "productionTo"),
    isDemo: existing.isDemo,
    ...(sourceUrl ? { sourceUrl } : {}),
  });

  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    });
  }

  try {
    await prisma.carModel.update({
      where: { id: existing.id },
      data: {
        make: parsed.data.make,
        model: parsed.data.model,
        generation: parsed.data.generation,
        productionFrom: parsed.data.productionFrom,
        productionTo: parsed.data.productionTo,
        sourceUrl: sourceUrl || null,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorState("Model sa istom markom, modelom i generacijom već postoji.", {
        fieldErrors: { generation: "Ovaj model i generacija već postoje u bazi." },
        values,
      });
    }
    throw error;
  }

  revalidateCatalog();
  return successState(
    existing.isDemo
      ? "DEMO model je sačuvan i ostaje označen kao DEMO."
      : "Podaci o modelu su sačuvani.",
  );
}

function parseVariantForm(formData: FormData, isDemo: boolean) {
  const sourceUrl = formText(formData, "sourceUrl");
  return variantInputSchema.safeParse({
    engine: formText(formData, "engine"),
    fuel: formText(formData, "fuel"),
    hp: formNumber(formData, "hp"),
    gearbox: formText(formData, "gearbox"),
    body: formText(formData, "body"),
    weightKg: formNumber(formData, "weightKg"),
    zeroTo100Sec: formNumber(formData, "zeroTo100Sec"),
    consumptionL100km: formNumber(formData, "consumptionL100km"),
    safetyRating: formNumber(formData, "safetyRating"),
    equipment: formText(formData, "equipment"),
    isDemo,
    ...(sourceUrl ? { sourceUrl } : {}),
  });
}

export async function createVariantAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const carModelId = formText(formData, "carModelId");
  const values = snapshotFormValues(formData, VARIANT_FIELDS);
  const car = await prisma.carModel.findUnique({ where: { id: carModelId } });
  if (!car) {
    return errorState("Vozilo više ne postoji u bazi.", { values });
  }
  if (car.isDemo) {
    return errorState(
      "DEMO model ne može da dobije stvarne varijante. Za stvarne podatke kreirajte novo vozilo.",
      { values },
    );
  }

  const parsed = parseVariantForm(formData, false);
  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    });
  }

  try {
    await prisma.variant.create({
      data: {
        carModelId: car.id,
        engine: parsed.data.engine,
        fuel: parsed.data.fuel,
        hp: parsed.data.hp,
        gearbox: parsed.data.gearbox,
        body: parsed.data.body,
        weightKg: parsed.data.weightKg,
        zeroTo100Sec: parsed.data.zeroTo100Sec,
        consumptionL100km: parsed.data.consumptionL100km,
        safetyRating: parsed.data.safetyRating,
        equipment: parsed.data.equipment,
        isDemo: false,
        sourceUrl: parsed.data.sourceUrl ?? null,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorState("Varijanta sa istim motorom, gorivom, menjačem i snagom već postoji.", {
        fieldErrors: { engine: "Ova kombinacija motora, goriva, menjača i snage već postoji." },
        values,
      });
    }
    throw error;
  }

  revalidateCatalog();
  return successState("Nova varijanta je dodata.");
}

export async function updateVariantAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const id = formText(formData, "id");
  const values = snapshotFormValues(formData, VARIANT_FIELDS);
  const existing = await prisma.variant.findUnique({ where: { id } });
  if (!existing) {
    return errorState("Varijanta više ne postoji u bazi.", { values });
  }

  const parsed = parseVariantForm(formData, existing.isDemo);
  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    });
  }

  try {
    await prisma.variant.update({
      where: { id: existing.id },
      data: {
        engine: parsed.data.engine,
        fuel: parsed.data.fuel,
        hp: parsed.data.hp,
        gearbox: parsed.data.gearbox,
        body: parsed.data.body,
        weightKg: parsed.data.weightKg,
        zeroTo100Sec: parsed.data.zeroTo100Sec,
        consumptionL100km: parsed.data.consumptionL100km,
        safetyRating: parsed.data.safetyRating,
        equipment: parsed.data.equipment,
        sourceUrl: formText(formData, "sourceUrl") || null,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorState("Varijanta sa istim motorom, gorivom, menjačem i snagom već postoji.", {
        fieldErrors: { engine: "Ova kombinacija motora, goriva, menjača i snage već postoji." },
        values,
      });
    }
    throw error;
  }

  revalidateCatalog();
  return successState(
    existing.isDemo
      ? "DEMO varijanta je sačuvana i ostaje označena kao DEMO."
      : "Podaci o varijanti su sačuvani.",
  );
}

export async function deleteVariantAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const id = formText(formData, "variantId");
  if (!id) return;

  const variant = await prisma.variant.findUnique({
    where: { id },
    include: { carModel: { select: { isDemo: true } } },
  });
  // DEMO data and real data never mix: DEMO variants cannot be deleted from the admin panel.
  if (!variant || variant.isDemo || variant.carModel.isDemo) return;

  await prisma.variant.delete({ where: { id: variant.id } });
  revalidateCatalog();
}

const ISSUE_FIELDS = [
  "title",
  "description",
  "severity",
  "estimatedRepairCostEur",
  "sourceUrl",
  "variantId",
] as const;

export async function createKnownIssueAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const carModelId = formText(formData, "carModelId");
  const values = snapshotFormValues(formData, ISSUE_FIELDS);
  const car = await prisma.carModel.findUnique({
    where: { id: carModelId },
    include: { variants: { select: { id: true } } },
  });
  if (!car) {
    return errorState("Vozilo više ne postoji u bazi.", { values });
  }
  if (car.isDemo) {
    return errorState(
      "DEMO model ne može da dobije stvarne poznate kvarove. Za stvarne podatke kreirajte novo vozilo.",
      { values },
    );
  }

  const variantIdRaw = formText(formData, "variantId");
  const parsed = knownIssueInputSchema.safeParse({
    title: formText(formData, "title"),
    description: formText(formData, "description"),
    severity: formText(formData, "severity"),
    estimatedRepairCostEur: formNumber(formData, "estimatedRepairCostEur"),
    sourceUrl: formText(formData, "sourceUrl"),
    isDemo: false,
  });

  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    });
  }

  if (variantIdRaw !== "" && !car.variants.some((variant) => variant.id === variantIdRaw)) {
    return errorState("Izabrana varijanta ne pripada ovom vozilu.", {
      fieldErrors: { variantId: "Izaberite varijantu koja pripada ovom vozilu." },
      values,
    });
  }

  await prisma.knownIssue.create({
    data: {
      carModelId: car.id,
      variantId: variantIdRaw === "" ? null : variantIdRaw,
      title: parsed.data.title,
      description: parsed.data.description,
      severity: parsed.data.severity,
      estimatedRepairCostEur: parsed.data.estimatedRepairCostEur,
      sourceUrl: parsed.data.sourceUrl,
      isDemo: false,
    },
  });

  revalidateCatalog();
  return successState("Poznati kvar je dodat i odmah se prikazuje na stranici automobila.");
}

export async function deleteKnownIssueAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const id = formText(formData, "issueId");
  if (!id) return;

  const issue = await prisma.knownIssue.findUnique({
    where: { id },
    include: { carModel: { select: { isDemo: true } } },
  });
  // DEMO known issues stay as seeded; only real issues can be deleted here.
  if (!issue || issue.isDemo || issue.carModel.isDemo) return;

  await prisma.knownIssue.delete({ where: { id: issue.id } });
  revalidateCatalog();
}
