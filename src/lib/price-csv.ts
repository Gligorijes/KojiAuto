import { parseCsv } from "./csv";
import { DAY_MS } from "./domain";
import { parseDateInput } from "./forms";
import { priceInputSchema, type PriceInput } from "./validation";

/** Required CSV columns (header names are case-insensitive). */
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

export const MAX_PRICE_CSV_ROWS = 500;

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

/**
 * Parses and validates a CSV of price snapshots. All-or-nothing: if any row
 * has an error, rows is empty and errors lists every problem found.
 * Imported rows are real data: isDemo is always false and sourceUrl is required.
 */
export function parsePriceCsv(
  text: string,
  variantsById: ReadonlyMap<string, PriceCsvVariant>,
  now: Date = new Date(),
): PriceCsvParseResult {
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

  const header = headerRow.map((cell) => cell.trim().toLowerCase());
  const missing = PRICE_CSV_COLUMNS.filter((column) => !header.includes(column.toLowerCase()));
  if (missing.length > 0) {
    return { rows: [], errors: [`Nedostaju obavezne kolone: ${missing.join(", ")}.`] };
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

  const columnIndex = new Map<string, number>();
  header.forEach((name, index) => {
    if (!columnIndex.has(name)) columnIndex.set(name, index);
  });

  const cell = (row: string[], column: string): string => {
    const index = columnIndex.get(column.toLowerCase());
    return index === undefined ? "" : (row[index] ?? "");
  };

  const rows: PriceCsvRow[] = [];
  const errors: string[] = [];

  dataRows.forEach((row, index) => {
    const line = index + 2; // header is line 1
    const prefix = `Red ${line}:`;

    if (row.length !== header.length) {
      errors.push(
        `${prefix} očekivano je ${header.length} kolona, a pronađeno je ${row.length}.`,
      );
      return;
    }

    const variantId = cell(row, "variantId").trim();
    const rawDate = cell(row, "date").trim();
    const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? parseDateInput(rawDate) : rawDate;

    const parsed = priceInputSchema.safeParse({
      modelYear: parseCsvNumber(cell(row, "modelYear")),
      minEur: parseCsvNumber(cell(row, "minEur")),
      medianEur: parseCsvNumber(cell(row, "medianEur")),
      maxEur: parseCsvNumber(cell(row, "maxEur")),
      adsCount: parseCsvNumber(cell(row, "adsCount")),
      source: cell(row, "source").trim(),
      sourceUrl: cell(row, "sourceUrl").trim(),
      date: dateValue,
      isDemo: false,
    });

    if (!parsed.success) {
      const seenFields = new Set<string>();
      for (const issue of parsed.error.issues) {
        const fieldKey = issue.path.map(String).join(".") || "red";
        // One message per field is enough (e.g. empty sourceUrl triggers both URL and source rules).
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
