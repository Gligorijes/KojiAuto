"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { logAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import {
  fieldErrorsFromZod,
  formNumber,
  formText,
  parseDateInput,
  snapshotFormValues,
} from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { carModelInputSchema, knownIssueInputSchema, variantInputSchema } from "@/lib/validation";

const CAR_FIELDS = [
  "make",
  "model",
  "generation",
  "productionFrom",
  "productionTo",
  "sourceUrl",
  "sourceCheckedAt",
] as const;

const VARIANT_FIELDS = [
  "engine",
  "fuel",
  "gearbox",
  "body",
  "hp",
  "weightKg",
  "zeroTo100Sec",
  "consumptionL100km",
  "safetyRating",
  "equipment",
  "sourceUrl",
  "sourceCheckedAt",
] as const;

const ISSUE_FIELDS = [
  "title",
  "description",
  "severity",
  "estimatedRepairCostEur",
  "mileageRange",
  "sourceUrl",
  "sourceCheckedAt",
  "variantId",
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

function checkedAtField(
  formData: FormData,
  isDemo: boolean,
  requiredMessage: string,
): { value?: Date; error?: string } {
  const raw = formText(formData, "sourceCheckedAt");
  if (raw === "") {
    return isDemo ? {} : { error: requiredMessage };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return { error: "Datum provere izvora nije ispravan." };
  }
  return { value: parseDateInput(raw) };
}

/* ------------------------------- car models ------------------------------- */

export async function createCarModelAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("cars");

  const values = snapshotFormValues(formData, CAR_FIELDS);
  const sourceUrl = formText(formData, "sourceUrl");
  const checked = checkedAtField(formData, false, "Datum provere izvora je obavezan za stvarno vozilo.");

  const parsed = carModelInputSchema.safeParse({
    make: formText(formData, "make"),
    model: formText(formData, "model"),
    generation: formText(formData, "generation"),
    productionFrom: formNumber(formData, "productionFrom"),
    productionTo: formNumber(formData, "productionTo"),
    isDemo: false,
    ...(sourceUrl ? { sourceUrl } : {}),
    ...(checked.value ? { sourceCheckedAt: checked.value } : {}),
  });

  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: { ...fieldErrorsFromZod(parsed.error), ...(checked.error ? { sourceCheckedAt: checked.error } : {}) },
      values,
    });
  }
  if (checked.error) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: { sourceCheckedAt: checked.error },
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
        sourceCheckedAt: checked.value ?? null,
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

  await logAudit({
    actor: session.user,
    action: "car.create",
    entityType: "car_model",
    entityId: createdId,
    summary: `Kreirano vozilo ${parsed.data.make} ${parsed.data.model} ${parsed.data.generation}.`,
  });

  revalidateCatalog();
  redirect(`/admin/vozila/${createdId}`);
}

export async function updateCarModelAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("cars");

  const id = formText(formData, "id");
  const values = snapshotFormValues(formData, CAR_FIELDS);
  const existing = await prisma.carModel.findUnique({ where: { id } });
  if (!existing) {
    return errorState("Vozilo više ne postoji u bazi.", { values });
  }

  const sourceUrl = formText(formData, "sourceUrl");
  const checked = checkedAtField(
    formData,
    existing.isDemo,
    "Datum provere izvora je obavezan za stvarne podatke.",
  );

  const parsed = carModelInputSchema.safeParse({
    make: formText(formData, "make"),
    model: formText(formData, "model"),
    generation: formText(formData, "generation"),
    productionFrom: formNumber(formData, "productionFrom"),
    productionTo: formNumber(formData, "productionTo"),
    isDemo: existing.isDemo,
    ...(sourceUrl ? { sourceUrl } : {}),
    ...(checked.value ? { sourceCheckedAt: checked.value } : {}),
  });

  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: { ...fieldErrorsFromZod(parsed.error), ...(checked.error ? { sourceCheckedAt: checked.error } : {}) },
      values,
    });
  }
  if (checked.error) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: { sourceCheckedAt: checked.error },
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
        sourceCheckedAt: checked.value ?? null,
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

  await logAudit({
    actor: session.user,
    action: "car.update",
    entityType: "car_model",
    entityId: existing.id,
    summary: `Izmenjen model ${existing.make} ${existing.model} ${existing.generation}.`,
    details: {
      before: {
        make: existing.make,
        model: existing.model,
        generation: existing.generation,
        productionFrom: existing.productionFrom,
        productionTo: existing.productionTo,
      },
      after: {
        make: parsed.data.make,
        model: parsed.data.model,
        generation: parsed.data.generation,
        productionFrom: parsed.data.productionFrom,
        productionTo: parsed.data.productionTo,
      },
    },
  });

  revalidateCatalog();
  return successState(
    existing.isDemo
      ? "DEMO model je sačuvan i ostaje označen kao DEMO."
      : "Podaci o modelu su sačuvani.",
  );
}

/* --------------------------------- variants -------------------------------- */

function parseVariantForm(formData: FormData, isDemo: boolean, checkedAt: Date | undefined) {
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
    ...(checkedAt ? { sourceCheckedAt: checkedAt } : {}),
  });
}

export async function createVariantAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("cars");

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

  const checked = checkedAtField(formData, false, "Datum provere izvora je obavezan za stvarnu varijantu.");
  const parsed = parseVariantForm(formData, false, checked.value);
  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: { ...fieldErrorsFromZod(parsed.error), ...(checked.error ? { sourceCheckedAt: checked.error } : {}) },
      values,
    });
  }
  if (checked.error) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: { sourceCheckedAt: checked.error },
      values,
    });
  }

  try {
    const created = await prisma.variant.create({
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
        sourceCheckedAt: checked.value ?? null,
      },
      select: { id: true },
    });

    await logAudit({
      actor: session.user,
      action: "variant.create",
      entityType: "variant",
      entityId: created.id,
      summary: `Dodata varijanta ${parsed.data.engine} (${parsed.data.hp} ks) za ${car.make} ${car.model} ${car.generation}.`,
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
  const session = await requirePermission("cars");

  const id = formText(formData, "id");
  const values = snapshotFormValues(formData, VARIANT_FIELDS);
  const existing = await prisma.variant.findUnique({
    where: { id },
    include: { carModel: { select: { make: true, model: true, generation: true } } },
  });
  if (!existing) {
    return errorState("Varijanta više ne postoji u bazi.", { values });
  }

  const checked = checkedAtField(
    formData,
    existing.isDemo,
    "Datum provere izvora je obavezan za stvarne podatke.",
  );
  const parsed = parseVariantForm(formData, existing.isDemo, checked.value);
  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: { ...fieldErrorsFromZod(parsed.error), ...(checked.error ? { sourceCheckedAt: checked.error } : {}) },
      values,
    });
  }
  if (checked.error) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: { sourceCheckedAt: checked.error },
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
        sourceCheckedAt: checked.value ?? null,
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

  await logAudit({
    actor: session.user,
    action: "variant.update",
    entityType: "variant",
    entityId: existing.id,
    summary: `Izmenjena varijanta ${existing.engine} za ${existing.carModel.make} ${existing.carModel.model} ${existing.carModel.generation}.`,
    details: {
      before: {
        engine: existing.engine,
        hp: existing.hp,
        weightKg: existing.weightKg,
        zeroTo100Sec: existing.zeroTo100Sec,
        consumptionL100km: existing.consumptionL100km,
        safetyRating: existing.safetyRating,
      },
      after: {
        engine: parsed.data.engine,
        hp: parsed.data.hp,
        weightKg: parsed.data.weightKg,
        zeroTo100Sec: parsed.data.zeroTo100Sec,
        consumptionL100km: parsed.data.consumptionL100km,
        safetyRating: parsed.data.safetyRating,
      },
    },
  });

  revalidateCatalog();
  return successState(
    existing.isDemo
      ? "DEMO varijanta je sačuvana i ostaje označena kao DEMO."
      : "Podaci o varijanti su sačuvani.",
  );
}

export async function deleteVariantAction(formData: FormData): Promise<void> {
  const session = await requirePermission("cars");

  const id = formText(formData, "variantId");
  if (!id) return;

  const variant = await prisma.variant.findUnique({
    where: { id },
    include: { carModel: { select: { make: true, model: true, generation: true, isDemo: true } } },
  });
  if (!variant || variant.isDemo || variant.carModel.isDemo) return;

  await prisma.variant.delete({ where: { id: variant.id } });

  await logAudit({
    actor: session.user,
    action: "variant.delete",
    entityType: "variant",
    entityId: variant.id,
    summary: `Obrisana varijanta ${variant.engine} za ${variant.carModel.make} ${variant.carModel.model} ${variant.carModel.generation}.`,
  });

  revalidateCatalog();
}

/* ------------------------------ known issues ------------------------------- */

export async function createKnownIssueAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("cars");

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
  const checked = checkedAtField(formData, false, "Datum provere izvora je obavezan za stvarni kvar.");
  const mileageRange = formText(formData, "mileageRange");

  const parsed = knownIssueInputSchema.safeParse({
    title: formText(formData, "title"),
    description: formText(formData, "description"),
    severity: formText(formData, "severity"),
    estimatedRepairCostEur: formNumber(formData, "estimatedRepairCostEur"),
    ...(mileageRange ? { mileageRange } : {}),
    sourceUrl: formText(formData, "sourceUrl"),
    ...(checked.value ? { sourceCheckedAt: checked.value } : {}),
    isDemo: false,
  });

  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: { ...fieldErrorsFromZod(parsed.error), ...(checked.error ? { sourceCheckedAt: checked.error } : {}) },
      values,
    });
  }
  if (checked.error) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: { sourceCheckedAt: checked.error },
      values,
    });
  }

  if (variantIdRaw !== "" && !car.variants.some((variant) => variant.id === variantIdRaw)) {
    return errorState("Izabrana varijanta ne pripada ovom vozilu.", {
      fieldErrors: { variantId: "Izaberite varijantu koja pripada ovom vozilu." },
      values,
    });
  }

  const created = await prisma.knownIssue.create({
    data: {
      carModelId: car.id,
      variantId: variantIdRaw === "" ? null : variantIdRaw,
      title: parsed.data.title,
      description: parsed.data.description,
      severity: parsed.data.severity,
      estimatedRepairCostEur: parsed.data.estimatedRepairCostEur,
      mileageRange: parsed.data.mileageRange ?? null,
      sourceUrl: parsed.data.sourceUrl,
      sourceCheckedAt: checked.value ?? null,
      isDemo: false,
    },
    select: { id: true },
  });

  await logAudit({
    actor: session.user,
    action: "issue.create",
    entityType: "known_issue",
    entityId: created.id,
    summary: `Dodat poznati kvar „${parsed.data.title}“ za ${car.make} ${car.model} ${car.generation}.`,
  });

  revalidateCatalog();
  return successState("Poznati kvar je dodat i odmah se prikazuje na stranici automobila.");
}

export async function deleteKnownIssueAction(formData: FormData): Promise<void> {
  const session = await requirePermission("cars");

  const id = formText(formData, "issueId");
  if (!id) return;

  const issue = await prisma.knownIssue.findUnique({
    where: { id },
    include: { carModel: { select: { make: true, model: true, isDemo: true } } },
  });
  if (!issue || issue.isDemo || issue.carModel.isDemo) return;

  await prisma.knownIssue.delete({ where: { id: issue.id } });

  await logAudit({
    actor: session.user,
    action: "issue.delete",
    entityType: "known_issue",
    entityId: issue.id,
    summary: `Obrisan poznati kvar „${issue.title}“ za ${issue.carModel.make} ${issue.carModel.model}.`,
  });

  revalidateCatalog();
}
