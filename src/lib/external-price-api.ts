import { z } from "zod";
import { logAudit, type AuditActor } from "./audit";
import { DAY_MS } from "./domain";
import { parseDateInput } from "./forms";
import { prisma } from "./prisma";
import { runSavedSearchCheck } from "./saved-searches";
import { priceInputSchema, type PriceInput } from "./validation";

/**
 * Optional connector for a permitted price API (scheduled via /api/cron/prices).
 * No scraping is implemented here: the operator must configure PRICE_API_URL for an
 * API/source that explicitly allows this use.
 *
 * Expected GET response (JSON): either an array of price objects or { "prices": [...] }.
 * Each price object: { variantId, modelYear, minEur, medianEur, maxEur, adsCount,
 * source, sourceUrl, region?, date: "YYYY-MM-DD" }.
 * Optional auth: PRICE_API_TOKEN is sent as "Authorization: Bearer <token>".
 */

const responseSchema = z.union([
  z.array(z.unknown()),
  z.object({ prices: z.array(z.unknown()) }),
]);

export type ExternalPriceImportResult = {
  imported: number;
  errors: string[];
};

export function externalPriceApiConfigured(): boolean {
  return Boolean(process.env.PRICE_API_URL?.trim());
}

export async function runExternalPriceImport(actor: AuditActor): Promise<ExternalPriceImportResult> {
  const apiUrl = process.env.PRICE_API_URL?.trim();
  if (!apiUrl) {
    return { imported: 0, errors: ["PRICE_API_URL nije podešen — uvoz iz spoljnog API-ja je isključen."] };
  }
  if (!/^https?:\/\//i.test(apiUrl)) {
    return { imported: 0, errors: ["PRICE_API_URL mora počinjati sa http:// ili https://."] };
  }

  let payload: unknown;
  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    const token = process.env.PRICE_API_TOKEN?.trim();
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(apiUrl, {
      headers,
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!response.ok) {
      return { imported: 0, errors: [`Spoljni API je vratio HTTP ${response.status}.`] };
    }
    payload = await response.json();
  } catch (error) {
    return {
      imported: 0,
      errors: [
        `Spoljni API nije dostupan: ${error instanceof Error ? error.message : "nepoznata greška"}.`,
      ],
    };
  }

  const shape = responseSchema.safeParse(payload);
  if (!shape.success) {
    return {
      imported: 0,
      errors: ['Odgovor API-ja mora biti JSON niz cena ili objekat { "prices": [...] }.'],
    };
  }
  const rawRows = Array.isArray(shape.data) ? shape.data : shape.data.prices;
  if (rawRows.length === 0) {
    return { imported: 0, errors: ["Spoljni API nije vratio nijednu cenu."] };
  }
  if (rawRows.length > 500) {
    return { imported: 0, errors: ["Spoljni API je vratio više od 500 cena u jednom pozivu."] };
  }

  const variants = await prisma.variant.findMany({
    include: { carModel: { select: { productionFrom: true, productionTo: true } } },
  });
  const variantsById = new Map(variants.map((variant) => [variant.id, variant]));
  const errors: string[] = [];
  const rows: Array<PriceInput & { variantId: string }> = [];

  rawRows.forEach((raw, index) => {
    const prefix = `Stavka ${index + 1}:`;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      errors.push(`${prefix} mora biti objekat.`);
      return;
    }
    const item = raw as Record<string, unknown>;
    const variantId = typeof item.variantId === "string" ? item.variantId.trim() : "";
    const rawDate = typeof item.date === "string" ? item.date.trim() : "";
    const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? parseDateInput(rawDate) : rawDate;
    const regionValue = typeof item.region === "string" ? item.region.trim() : "";

    const parsed = priceInputSchema.safeParse({
      modelYear: item.modelYear,
      minEur: item.minEur,
      medianEur: item.medianEur,
      maxEur: item.maxEur,
      adsCount: item.adsCount,
      source: typeof item.source === "string" ? item.source : "",
      sourceUrl: typeof item.sourceUrl === "string" ? item.sourceUrl : "",
      ...(regionValue ? { region: regionValue } : {}),
      date: dateValue,
      isDemo: false,
    });
    if (!parsed.success) {
      errors.push(`${prefix} ${parsed.error.issues[0]?.message ?? "neispravan unos."}`);
      return;
    }
    if (!variantId) {
      errors.push(`${prefix} variantId je obavezan.`);
      return;
    }
    const variant = variantsById.get(variantId);
    if (!variant) {
      errors.push(`${prefix} nepoznata varijanta „${variantId}“.`);
      return;
    }
    if (
      parsed.data.modelYear < variant.carModel.productionFrom ||
      parsed.data.modelYear > variant.carModel.productionTo
    ) {
      errors.push(
        `${prefix} godište ${parsed.data.modelYear} je izvan proizvodnje varijante (${variant.carModel.productionFrom}–${variant.carModel.productionTo}).`,
      );
      return;
    }
    if (parsed.data.date.getTime() > Date.now() + DAY_MS) {
      errors.push(`${prefix} datum cene ne može biti u budućnosti.`);
      return;
    }
    rows.push({ ...parsed.data, variantId });
  });

  if (errors.length > 0) return { imported: 0, errors };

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

  let apiHost = "nepoznat";
  try {
    apiHost = new URL(apiUrl).host;
  } catch {
    // already validated above; keep fallback
  }

  await logAudit({
    actor,
    action: "price.import_api",
    entityType: "price",
    summary: `Uvoz iz dozvoljenog spoljnog API-ja (${apiHost}): uvezeno ${rows.length} cena.`,
    details: { apiHost, count: rows.length, sources: [...new Set(rows.map((row) => row.source))].slice(0, 10) },
  });

  try {
    await runSavedSearchCheck();
  } catch (error) {
    console.error("Provera sačuvanih pretraga posle API uvoza nije uspela:", error);
  }

  return { imported: rows.length, errors: [] };
}
