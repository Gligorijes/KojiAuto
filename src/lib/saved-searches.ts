import { randomBytes } from "node:crypto";
import { getCatalog } from "./cars";
import { appUrl, queueEmail } from "./email";
import { formatEur, plural } from "./format";
import { bodyLabels, fuelLabels, gearboxLabels, styleLabels } from "./labels";
import { prisma } from "./prisma";
import type { SearchFilters } from "./ranking";
import { searchCars } from "./ranking";
import { FILTER_PARAM_KEYS, parseSearchFilters } from "./search-filters";

/**
 * Saved searches store a canonical filter query and a signature of the last
 * seen result set (variant id + model year + median price). When prices or
 * availability change (e.g. after a price entry/CSV import or via cron), a
 * notification email is queued for new or re-priced matches.
 */

type SavedResultEntry = [variantId: string, modelYear: number, medianEur: number];

export function queryFromFilters(filters: SearchFilters): string {
  const params = new URLSearchParams();
  params.set(FILTER_PARAM_KEYS.style, filters.style);
  if (filters.maxBudget !== undefined) params.set(FILTER_PARAM_KEYS.maxBudget, String(filters.maxBudget));
  if (filters.maxHp !== undefined) params.set(FILTER_PARAM_KEYS.maxHp, String(filters.maxHp));
  if (filters.fuel !== undefined) params.set(FILTER_PARAM_KEYS.fuel, filters.fuel);
  if (filters.gearbox !== undefined) params.set(FILTER_PARAM_KEYS.gearbox, filters.gearbox);
  if (filters.body !== undefined) params.set(FILTER_PARAM_KEYS.body, filters.body);
  if (filters.minYear !== undefined) params.set(FILTER_PARAM_KEYS.minYear, String(filters.minYear));
  if (filters.maxYear !== undefined) params.set(FILTER_PARAM_KEYS.maxYear, String(filters.maxYear));
  if (filters.text) params.set("q", filters.text);
  return params.toString();
}

export function filtersFromQuery(query: string): SearchFilters {
  const params = new URLSearchParams(query);
  const raw: Record<string, string | undefined> = {};
  for (const key of params.keys()) {
    const value = params.get(key);
    if (value !== null) raw[key] = value;
  }
  return parseSearchFilters(raw);
}

export function describeFilters(filters: SearchFilters): string {
  const parts: string[] = [`Stil: ${styleLabels[filters.style]}`];
  if (filters.maxBudget !== undefined) parts.push(`Budžet do ${formatEur(filters.maxBudget)}`);
  if (filters.maxHp !== undefined) parts.push(`Do ${filters.maxHp} ks`);
  if (filters.fuel) parts.push(fuelLabels[filters.fuel]);
  if (filters.gearbox) parts.push(gearboxLabels[filters.gearbox]);
  if (filters.body) parts.push(bodyLabels[filters.body]);
  if (filters.minYear !== undefined && filters.maxYear !== undefined) {
    parts.push(`Godište ${filters.minYear}–${filters.maxYear}.`);
  } else if (filters.minYear !== undefined) {
    parts.push(`Godište od ${filters.minYear}.`);
  } else if (filters.maxYear !== undefined) {
    parts.push(`Godište do ${filters.maxYear}.`);
  }
  if (filters.text) parts.push(`tekst: „${filters.text}“`);
  return parts.join(" · ");
}

function signatureOfResults(
  results: ReturnType<typeof searchCars>["results"],
): { signature: string; entries: SavedResultEntry[] } {
  const entries: SavedResultEntry[] = results.map((result) => [
    result.variant.id,
    result.selectedYear,
    result.chosenPrice.medianEur,
  ]);
  return { signature: JSON.stringify(entries), entries };
}

function parseSignature(signature: string | null): SavedResultEntry[] | null {
  if (!signature) return null;
  try {
    const parsed: unknown = JSON.parse(signature);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (item): item is SavedResultEntry =>
        Array.isArray(item) &&
        typeof item[0] === "string" &&
        typeof item[1] === "number" &&
        typeof item[2] === "number",
    );
  } catch {
    return null;
  }
}

function entryKey(entry: SavedResultEntry): string {
  return `${entry[0]}:${entry[1]}`;
}

function resultLabel(result: ReturnType<typeof searchCars>["results"][number]): string {
  return `${result.car.make} ${result.car.model} ${result.variant.engine} (${result.selectedYear}.)`;
}

export async function createSavedSearch(input: {
  email: string;
  filters: SearchFilters;
}): Promise<{ id: string; token: string }> {
  const email = input.email.trim().toLowerCase();
  const query = queryFromFilters(input.filters);
  const token = randomBytes(24).toString("hex");
  const now = new Date();

  const catalog = await getCatalog();
  const results = searchCars(catalog, input.filters, now).results;
  const { signature } = signatureOfResults(results);

  const saved = await prisma.savedSearch.create({
    data: {
      email,
      query,
      token,
      lastResultSignature: signature,
      lastResultCount: results.length,
      lastCheckedAt: now,
    },
    select: { id: true, token: true },
  });

  const manageUrl = `${appUrl()}/pretrage/${saved.token}`;
  await queueEmail({
    to: email,
    kind: "saved_search",
    subject: "KojiAuto: pretraga je sačuvana",
    text: [
      "Zdravo,",
      "",
      "Sačuvali ste pretragu na KojiAuto:",
      describeFilters(input.filters),
      "",
      `Trenutno odgovara ${plural(results.length, { one: "automobil", few: "automobila", many: "automobila" })}.`,
      "Javićemo vam kada se pojavi novi automobil u rezultatima ili kada se promeni cena.",
      "",
      `Pregled i upravljanje pretragom: ${manageUrl}`,
      "",
      "Ako niste vi sačuvali ovu pretragu, ignorišite ovaj email.",
      "KojiAuto — vodič za polovne automobile",
    ].join("\n"),
  });

  return { id: saved.id, token: saved.token };
}

export async function findSavedSearchByToken(token: string) {
  return prisma.savedSearch.findUnique({ where: { token } });
}

export async function sendSavedSearchTest(token: string): Promise<boolean> {
  const saved = await prisma.savedSearch.findUnique({ where: { token } });
  if (!saved || saved.unsubscribedAt) return false;

  const filters = filtersFromQuery(saved.query);
  const catalog = await getCatalog();
  const results = searchCars(catalog, filters, new Date()).results;
  const manageUrl = `${appUrl()}/pretrage/${saved.token}`;
  const preview = results
    .slice(0, 5)
    .map((result, index) => `${index + 1}. ${resultLabel(result)} — ${formatEur(result.chosenPrice.medianEur)}`)
    .join("\n");

  await queueEmail({
    to: saved.email,
    kind: "saved_search_test",
    subject: "KojiAuto: probno obaveštenje za sačuvanu pretragu",
    text: [
      "Zdravo,",
      "",
      "Ovo je probno obaveštenje za vašu sačuvanu pretragu:",
      describeFilters(filters),
      "",
      results.length > 0
        ? `Trenutno odgovara ${plural(results.length, { one: "automobil", few: "automobila", many: "automobila" })}:\n${preview}`
        : "Trenutno nema automobila koji odgovaraju ovoj pretrazi.",
      "",
      `Upravljanje pretragom: ${manageUrl}`,
    ].join("\n"),
  });
  return true;
}

export async function deleteSavedSearchByToken(token: string): Promise<boolean> {
  const deleted = await prisma.savedSearch.deleteMany({ where: { token } });
  return deleted.count > 0;
}

export type SavedSearchCheckResult = {
  checked: number;
  notified: number;
};

/**
 * Re-runs active saved searches and queues notification emails when the
 * result signature changed (new eligible car, price change, or removed car).
 * Safe to call from admin actions, cron endpoints or scripts.
 */
export async function runSavedSearchCheck(
  options: { token?: string; now?: Date } = {},
): Promise<SavedSearchCheckResult> {
  const now = options.now ?? new Date();
  const records = await prisma.savedSearch.findMany({
    where: {
      unsubscribedAt: null,
      ...(options.token ? { token: options.token } : {}),
    },
    orderBy: { createdAt: "asc" },
  });
  if (records.length === 0) return { checked: 0, notified: 0 };

  const catalog = await getCatalog();
  let notified = 0;

  for (const record of records) {
    const filters = filtersFromQuery(record.query);
    const results = searchCars(catalog, filters, now).results;
    const { signature, entries } = signatureOfResults(results);
    const previous = parseSignature(record.lastResultSignature);
    let shouldNotify = false;
    let emailText = "";

    if (previous && signature !== record.lastResultSignature) {
      const previousByKey = new Map(previous.map((entry) => [entryKey(entry), entry]));
      const currentKeys = new Set(entries.map(entryKey));
      const newLines: string[] = [];
      const changedLines: string[] = [];

      for (const result of results) {
        const entry: SavedResultEntry = [result.variant.id, result.selectedYear, result.chosenPrice.medianEur];
        const old = previousByKey.get(entryKey(entry));
        if (!old) {
          newLines.push(`• ${resultLabel(result)} — ${formatEur(entry[2])}`);
        } else if (old[2] !== entry[2]) {
          changedLines.push(
            `• ${resultLabel(result)} — ${formatEur(old[2])} → ${formatEur(entry[2])}`,
          );
        }
      }
      for (const old of previous) {
        if (!currentKeys.has(entryKey(old))) {
          // We do not have labels for removed entries beyond the saved signature; a general note is enough.
          changedLines.push(`• Jedan automobil više nije u rezultatima (${old[1]}.)`);
        }
      }

      shouldNotify = true;
      const manageUrl = `${appUrl()}/pretrage/${record.token}`;
      emailText = [
        "Zdravo,",
        "",
        "Došlo je do promene u vašoj sačuvanoj pretrazi:",
        describeFilters(filters),
        "",
        ...(newLines.length > 0 ? ["Novo u rezultatima:", ...newLines, ""] : []),
        ...(changedLines.length > 0 ? ["Promene:", ...changedLines, ""] : []),
        `Trenutno odgovara ${plural(results.length, { one: "automobil", few: "automobila", many: "automobila" })}.`,
        "",
        `Pogledajte rezultate i podesite pretragu: ${manageUrl}`,
        "",
        "KojiAuto — vodič za polovne automobile",
      ].join("\n");
    }

    if (shouldNotify) {
      await queueEmail({
        to: record.email,
        kind: "saved_search_match",
        subject: "KojiAuto: promena u sačuvanoj pretrazi",
        text: emailText,
      });
      notified += 1;
    }

    await prisma.savedSearch.update({
      where: { id: record.id },
      data: {
        lastResultSignature: signature,
        lastResultCount: results.length,
        lastCheckedAt: now,
        ...(shouldNotify ? { lastNotifiedAt: now } : {}),
      },
    });
  }

  return { checked: records.length, notified };
}
