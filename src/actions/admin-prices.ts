"use server";

import { revalidatePath } from "next/cache";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { logAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import { DAY_MS } from "@/lib/domain";
import { plural } from "@/lib/format";
import {
  fieldErrorsFromZod,
  formNumber,
  formText,
  parseDateInput,
  snapshotFormValues,
} from "@/lib/forms";
import { parsePriceCsv, type PriceCsvMapping } from "@/lib/price-csv";
import { prisma } from "@/lib/prisma";
import { runSavedSearchCheck } from "@/lib/saved-searches";
import { priceInputSchema } from "@/lib/validation";

const PRICE_FIELDS = [
  "variantId",
  "modelYear",
  "minEur",
  "medianEur",
  "maxEur",
  "adsCount",
  "source",
  "sourceUrl",
  "region",
  "date",
] as const;

const MAX_SHOWN_CSV_ERRORS = 25;

function revalidateCatalog(): void {
  revalidatePath("/", "layout");
}

function formDate(value: string): Date | string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseDateInput(value) : value;
}

async function notifySavedSearches(): Promise<void> {
  try {
    await runSavedSearchCheck();
  } catch (error) {
    console.error("Provera sačuvanih pretraga nije uspela:", error);
  }
}

export async function savePriceAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("prices");

  const values = snapshotFormValues(formData, PRICE_FIELDS);
  const variantId = formText(formData, "variantId");
  if (!variantId) {
    return errorState("Izaberite varijantu.", {
      fieldErrors: { variantId: "Izaberite varijantu." },
      values,
    });
  }

  const variant = await prisma.variant.findUnique({
    where: { id: variantId },
    include: {
      carModel: { select: { productionFrom: true, productionTo: true } },
    },
  });
  if (!variant) {
    return errorState("Izabrana varijanta više ne postoji.", {
      fieldErrors: { variantId: "Izaberite drugu varijantu." },
      values,
    });
  }

  const region = formText(formData, "region");
  const parsed = priceInputSchema.safeParse({
    modelYear: formNumber(formData, "modelYear"),
    minEur: formNumber(formData, "minEur"),
    medianEur: formNumber(formData, "medianEur"),
    maxEur: formNumber(formData, "maxEur"),
    adsCount: formNumber(formData, "adsCount"),
    source: formText(formData, "source"),
    sourceUrl: formText(formData, "sourceUrl"),
    ...(region ? { region } : {}),
    date: formDate(formText(formData, "date")),
    isDemo: false,
  });

  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    });
  }

  const { productionFrom, productionTo } = variant.carModel;
  if (parsed.data.modelYear < productionFrom || parsed.data.modelYear > productionTo) {
    return errorState("Godište je izvan godina proizvodnje izabrane varijante.", {
      fieldErrors: {
        modelYear: `Godište mora biti između ${productionFrom} i ${productionTo}.`,
      },
      values,
    });
  }

  if (parsed.data.date.getTime() > Date.now() + DAY_MS) {
    return errorState("Datum cene ne može biti u budućnosti.", {
      fieldErrors: { date: "Datum cene ne može biti u budućnosti." },
      values,
    });
  }

  // Prices entered by the admin are real data, never DEMO.
  const created = await prisma.price.create({
    data: {
      variantId: variant.id,
      modelYear: parsed.data.modelYear,
      minEur: parsed.data.minEur,
      medianEur: parsed.data.medianEur,
      maxEur: parsed.data.maxEur,
      adsCount: parsed.data.adsCount,
      source: parsed.data.source,
      sourceUrl: parsed.data.sourceUrl ?? null,
      region: parsed.data.region ?? null,
      date: parsed.data.date,
      isDemo: false,
    },
    select: { id: true },
  });

  await logAudit({
    actor: session.user,
    action: "price.create",
    entityType: "price",
    entityId: created.id,
    summary: `Uneta cena za ${variant.engine} (${parsed.data.modelYear}): medijana ${parsed.data.medianEur} €.`,
    details: { variantId: variant.id, ...parsed.data },
  });

  await notifySavedSearches();
  revalidateCatalog();
  return successState(
    `Cena za ${variant.engine} (${parsed.data.modelYear}) je uneta. Pojaviće se u pretrazi i na stranici automobila.`,
  );
}

export async function deletePriceAction(formData: FormData): Promise<void> {
  const session = await requirePermission("prices");

  const id = formText(formData, "priceId");
  if (!id) return;

  const price = await prisma.price.findUnique({
    where: { id },
    select: { id: true, isDemo: true, deletedAt: true, modelYear: true, medianEur: true, variantId: true },
  });
  // DEMO prices are managed only by the seed script and cannot be deleted here.
  if (!price || price.isDemo || price.deletedAt) return;

  await prisma.price.update({ where: { id: price.id }, data: { deletedAt: new Date() } });

  await logAudit({
    actor: session.user,
    action: "price.delete",
    entityType: "price",
    entityId: price.id,
    summary: `Obrisana cena (soft delete) za varijantu ${price.variantId}, ${price.modelYear}.: ${price.medianEur} €.`,
  });

  await notifySavedSearches();
  revalidateCatalog();
}

export async function importPricesCsvAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("prices");

  const csvText = formText(formData, "csvText");
  if (csvText === "") {
    return errorState("Izaberite CSV fajl za uvoz.");
  }

  let mapping: PriceCsvMapping | undefined;
  const mappingRaw = formText(formData, "mapping");
  if (mappingRaw !== "") {
    try {
      const parsedMapping: unknown = JSON.parse(mappingRaw);
      if (typeof parsedMapping !== "object" || parsedMapping === null || Array.isArray(parsedMapping)) {
        throw new Error("Mapping nije objekat.");
      }
      mapping = parsedMapping as PriceCsvMapping;
    } catch {
      return errorState("Mapiranje kolona nije ispravno. Pokušajte ponovo.");
    }
  }

  const variantRows = await prisma.variant.findMany({
    include: { carModel: { select: { productionFrom: true, productionTo: true } } },
  });
  const variantsById = new Map(
    variantRows.map((variant) => [
      variant.id,
      {
        id: variant.id,
        productionFrom: variant.carModel.productionFrom,
        productionTo: variant.carModel.productionTo,
      },
    ]),
  );

  const result = parsePriceCsv(csvText, variantsById, new Date(), mapping);
  if (result.errors.length > 0) {
    const shown = result.errors.slice(0, MAX_SHOWN_CSV_ERRORS);
    if (result.errors.length > shown.length) {
      shown.push(`… i još ${result.errors.length - shown.length} grešaka.`);
    }
    return errorState(
      `CSV nije uvezen: pronađeno je ${plural(result.errors.length, {
        one: "greška",
        few: "greške",
        many: "grešaka",
      })}. Ništa nije upisano u bazu.`,
      { errors: shown },
    );
  }

  const now = Date.now();
  const rows = result.rows;
  const futureRow = rows.find((row) => row.date.getTime() > now + DAY_MS);
  if (futureRow) {
    return errorState("CSV nije uvezen: datum cene ne može biti u budućnosti.");
  }

  await prisma.price.createMany({
    data: rows.map((row) => ({
      variantId: row.variantId,
      modelYear: row.modelYear,
      minEur: row.minEur,
      medianEur: row.medianEur,
      maxEur: row.maxEur,
      adsCount: row.adsCount,
      source: row.source,
      sourceUrl: row.sourceUrl ?? null,
      region: row.region ?? null,
      date: row.date,
      isDemo: false,
    })),
  });

  await logAudit({
    actor: session.user,
    action: "price.import_csv",
    entityType: "price",
    summary: `CSV uvoz: uvezeno ${plural(rows.length, { one: "cena", few: "cene", many: "cena" })}.`,
    details: {
      count: rows.length,
      sumMedianEur: rows.reduce((sum, row) => sum + row.medianEur, 0),
      sources: [...new Set(rows.map((row) => row.source))].slice(0, 10),
      mapping: mapping ?? "automatski",
    },
  });

  await notifySavedSearches();
  revalidateCatalog();
  return successState(
    `Uspešno je uvezeno ${plural(rows.length, { one: "cena", few: "cene", many: "cena" })} iz CSV fajla.`,
  );
}
