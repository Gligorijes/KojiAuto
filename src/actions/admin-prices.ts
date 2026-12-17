"use server";

import { revalidatePath } from "next/cache";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { requireAdmin } from "@/lib/auth";
import { DAY_MS } from "@/lib/domain";
import { plural } from "@/lib/format";
import {
  fieldErrorsFromZod,
  formNumber,
  formText,
  parseDateInput,
  snapshotFormValues,
} from "@/lib/forms";
import { parsePriceCsv } from "@/lib/price-csv";
import { prisma } from "@/lib/prisma";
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
  "date",
] as const;

const MAX_CSV_FILE_BYTES = 512 * 1024;
const MAX_SHOWN_CSV_ERRORS = 25;

function revalidateCatalog(): void {
  revalidatePath("/", "layout");
}

function formDate(value: string): Date | string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseDateInput(value) : value;
}

export async function savePriceAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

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

  const parsed = priceInputSchema.safeParse({
    modelYear: formNumber(formData, "modelYear"),
    minEur: formNumber(formData, "minEur"),
    medianEur: formNumber(formData, "medianEur"),
    maxEur: formNumber(formData, "maxEur"),
    adsCount: formNumber(formData, "adsCount"),
    source: formText(formData, "source"),
    sourceUrl: formText(formData, "sourceUrl"),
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
  await prisma.price.create({
    data: {
      variantId: variant.id,
      modelYear: parsed.data.modelYear,
      minEur: parsed.data.minEur,
      medianEur: parsed.data.medianEur,
      maxEur: parsed.data.maxEur,
      adsCount: parsed.data.adsCount,
      source: parsed.data.source,
      sourceUrl: parsed.data.sourceUrl ?? null,
      date: parsed.data.date,
      isDemo: false,
    },
  });

  revalidateCatalog();
  return successState(
    `Cena za ${variant.engine} (${parsed.data.modelYear}) je uneta. Pojaviće se u pretrazi i na stranici automobila.`,
  );
}

export async function deletePriceAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const id = formText(formData, "priceId");
  if (!id) return;

  const price = await prisma.price.findUnique({ where: { id }, select: { id: true, isDemo: true } });
  // DEMO prices are managed only by the seed script and cannot be deleted here.
  if (!price || price.isDemo) return;

  await prisma.price.delete({ where: { id: price.id } });
  revalidateCatalog();
}

export async function importPricesCsvAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return errorState("Izaberite CSV fajl za uvoz.");
  }
  if (file.size > MAX_CSV_FILE_BYTES) {
    return errorState("CSV fajl je prevelik (najviše 512 KB).");
  }
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return errorState("Izaberite fajl sa .csv ekstenzijom.");
  }

  let text: string;
  try {
    text = await file.text();
  } catch {
    return errorState("CSV fajl nije moguće pročitati.");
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

  const result = parsePriceCsv(text, variantsById, new Date());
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
  const alreadyFuture = rows.find((row) => row.date.getTime() > now + DAY_MS);
  if (alreadyFuture) {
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
      date: row.date,
      isDemo: false,
    })),
  });

  revalidateCatalog();
  return successState(
    `Uspešno je uvezeno ${plural(rows.length, { one: "cena", few: "cene", many: "cena" })} iz CSV fajla.`,
  );
}
