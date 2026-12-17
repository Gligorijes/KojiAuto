import { parseCsv } from "./csv";
import { DAY_MS } from "./domain";
import { parseDateInput } from "./forms";
import { priceInputSchema, type PriceInput } from "./validation";

/** Required CSV columns (header names are case-insensitive when no explicit mapping is used). */
export const PRICE_CSV_COLUMNS = [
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

/** Optional columns mapped automatically when present. */
export const PRICE_CSV_OPTIONAL_COLUMNS = ["region"] as const;

export const MAX_PRICE_CSV_ROWS = 500;
export const MAX_PRICE_CSV_CHARS = 600_000;

export type PriceCsvField = (typeof PRICE_CSV_COLUMNS)[number];

/** target column -> source CSV header name (case-insensitive). */
export type PriceCsvMapping = Partial<Record<PriceCsvField | "region", string>>;

export type PriceCsvVariant = {
  id: string;
  productionFrom: number;
  productionTo: number;
};

export type PriceCsvRow = PriceInput & { variantId: string };

export type PriceCsvParseResult = {
  rows: PriceCsvRow[];
  errors: string[];
};

function parseCsvNumber(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "") return Number.NaN;
  return Number(trimmed);
}

function resolveMapping(
  header: string[],
  mapping: PriceCsvMapping | undefined,
  table: string[][],
): { cell: (row: string[], target: PriceCsvField | "region") => string; errors: string[]; headerLength: number } {
  const errors: string[] = [];
  const indexByTarget = new Map<string, number>();

  const headerIndex = (sourceName: string): number => header.indexOf(sourceName.trim().toLowerCase());

  if (mapping) {
    for (const target of PRICE_CSV_COLUMNS) {
      const sourceName = mapping[target];
      if (!sourceName || sourceName.trim() === "") {
        errors.push(`Kolona „${target}“ nije mapirana na kolonu iz CSV fajla.`);
        continue;
      }
      const index = headerIndex(sourceName);
      if (index === -1) {
        errors.push(`Mapirana kolona „${sourceName}“ za „${target}“ ne postoji u zaglavlju CSV fajla.`);
        continue;
      }
      indexByTarget.set(target, index);
    }
    if (mapping.region && mapping.region.trim() !== "") {
      const index = headerIndex(mapping.region);
      if (index === -1) {
        errors.push(`Mapirana kolona „${mapping.region}“ za „region“ ne postoji u zaglavlju CSV fajla.`);
      } else {
        indexByTarget.set("region", index);
      }
    }
  } else {
    for (const target of PRICE_CSV_COLUMNS) {
      const index = headerIndex(target);
      if (index !== -1) indexByTarget.set(target, index);
    }
    const missing = PRICE_CSV_COLUMNS.filter((column) => !indexByTarget.has(column));
    if (missing.length > 0) {
      errors.push(`Nedostaju obavezne kolone: ${missing.join(", ")}.`);
    }
  }

  if (!mapping) {
    const regionIndex = headerIndex("region");
    if (regionIndex !== -1) indexByTarget.set("region", regionIndex);
  }

  const headerLength = table[0]?.length ?? 0;
  const cell = (row: string[], target: PriceCsvField | "region"): string => {
    const index = indexByTarget.get(target);
    return index === undefined ? "" : (row[index] ?? "");
  };

  return { cell, errors, headerLength };
}

/**
 * Parses and validates a CSV of price snapshots. All-or-nothing: if any row
 * has an error, rows is empty and errors lists every problem found.
 * Imported rows are real data: isDemo is always false and sourceUrl is required.
 * An optional mapping lets the admin connect differently named CSV columns.
 */
export function parsePriceCsv(
  text: string,
  variantsById: ReadonlyMap<string, PriceCsvVariant>,
  now: Date = new Date(),
  mapping?: PriceCsvMapping,
): PriceCsvParseResult {
  if (text.length > MAX_PRICE_CSV_CHARS) {
    return { rows: [], errors: ["CSV fajl je prevelik (najviše 512 KB)."] };
  }

  let table: string[][];
  try {
    table = parseCsv(text);
  } catch (error) {
    return {
      rows: [],
      errors: [error instanceof Error ? error.message : "CSV fajl nije moguće pročitati."],
    };
  }

  if (table.length === 0) {
    return { rows: [], errors: ["CSV fajl je prazan."] };
  }

  const headerRow = table[0];
  if (!headerRow) return { rows: [], errors: ["CSV fajl je prazan."] };

  const header = headerRow.map((cellValue) => cellValue.trim().toLowerCase());
  const { cell, errors: headerErrors, headerLength } = resolveMapping(header, mapping, table);
  if (headerErrors.length > 0) {
    return { rows: [], errors: headerErrors };
  }

  const dataRows = table.slice(1);
  if (dataRows.length === 0) {
    return { rows: [], errors: ["CSV nema nijedan red sa cenom."] };
  }
  if (dataRows.length > MAX_PRICE_CSV_ROWS) {
    return {
      rows: [],
      errors: [`CSV može imati najviše ${MAX_PRICE_CSV_ROWS} redova, a ima ${dataRows.length}.`],
    };
  }

  const rows: PriceCsvRow[] = [];
  const errors: string[] = [];

  dataRows.forEach((row, index) => {
    const line = index + 2; // header is line 1
    const prefix = `Red ${line}:`;

    if (row.length !== headerLength) {
      errors.push(`${prefix} očekivano je ${headerLength} kolona, a pronađeno je ${row.length}.`);
      return;
    }

    const variantId = cell(row, "variantId").trim();
    const rawDate = cell(row, "date").trim();
    const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? parseDateInput(rawDate) : rawDate;
    const regionValue = cell(row, "region").trim();

    const parsed = priceInputSchema.safeParse({
      modelYear: parseCsvNumber(cell(row, "modelYear")),
      minEur: parseCsvNumber(cell(row, "minEur")),
      medianEur: parseCsvNumber(cell(row, "medianEur")),
      maxEur: parseCsvNumber(cell(row, "maxEur")),
      adsCount: parseCsvNumber(cell(row, "adsCount")),
      source: cell(row, "source").trim(),
      sourceUrl: cell(row, "sourceUrl").trim(),
      ...(regionValue ? { region: regionValue } : {}),
      date: dateValue,
      isDemo: false,
    });

    if (!parsed.success) {
      const seenFields = new Set<string>();
      for (const issue of parsed.error.issues) {
        const fieldKey = issue.path.map(String).join(".") || "red";
        if (seenFields.has(fieldKey)) continue;
        seenFields.add(fieldKey);
        const field = typeof issue.path[0] === "string" ? `${issue.path[0]}: ` : "";
        errors.push(`${prefix} ${field}${issue.message}`);
      }
      return;
    }

    if (variantId === "") {
      errors.push(`${prefix} variantId: Šifra varijante je obavezna.`);
      return;
    }

    const variant = variantsById.get(variantId);
    if (!variant) {
      errors.push(`${prefix} variantId: Nepoznata varijanta „${variantId}“.`);
      return;
    }
    if (parsed.data.modelYear < variant.productionFrom || parsed.data.modelYear > variant.productionTo) {
      errors.push(
        `${prefix} modelYear: Godište ${parsed.data.modelYear} je izvan proizvodnje varijante (${variant.productionFrom}–${variant.productionTo}).`,
      );
      return;
    }
    if (parsed.data.date.getTime() > now.getTime() + DAY_MS) {
      errors.push(`${prefix} date: Datum cene ne može biti u budućnosti.`);
      return;
    }

    rows.push({ ...parsed.data, variantId });
  });

  if (errors.length > 0) return { rows: [], errors };
  return { rows, errors: [] };
}
