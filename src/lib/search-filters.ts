import { z } from "zod";
import { BODIES, FUELS, GEARBOXES, STYLES, type Body, type Fuel, type Gearbox, type Style } from "./domain";
import { parseQuickSearch } from "./quick-search";
import type { SearchFilters } from "./ranking";

/** URL query parameter names (Serbian Latin) used by the home page search form. */
export const FILTER_PARAM_KEYS = {
  maxBudget: "budzet",
  maxHp: "maxks",
  fuel: "gorivo",
  gearbox: "menjac",
  body: "karoserija",
  minYear: "od",
  maxYear: "dogodine",
  style: "stil",
} as const;

const MAX_YEAR = new Date().getFullYear() + 1;

function emptyToUndefined(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
  }
  return value;
}

const optionalInteger = (min: number, max: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(min).max(max).optional().catch(undefined),
  );

const optionalEnum = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(emptyToUndefined, z.enum(values).optional().catch(undefined));

const searchQuerySchema = z.object({
  [FILTER_PARAM_KEYS.maxBudget]: optionalInteger(500, 10_000_000),
  [FILTER_PARAM_KEYS.maxHp]: optionalInteger(30, 2000),
  [FILTER_PARAM_KEYS.fuel]: optionalEnum(FUELS),
  [FILTER_PARAM_KEYS.gearbox]: optionalEnum(GEARBOXES),
  [FILTER_PARAM_KEYS.body]: optionalEnum(BODIES),
  [FILTER_PARAM_KEYS.minYear]: optionalInteger(1950, MAX_YEAR),
  [FILTER_PARAM_KEYS.maxYear]: optionalInteger(1950, MAX_YEAR),
  [FILTER_PARAM_KEYS.style]: z.preprocess(emptyToUndefined, z.enum(STYLES).optional().catch(undefined)),
});

export type RawSearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function parseStyle(value: string | null | undefined): Style {
  return STYLES.includes(value as Style) ? (value as Style) : "best_buy";
}

export function parseYear(value: string | null | undefined): number | undefined {
  if (!value || !/^\d{4}$/.test(value)) return undefined;
  const year = Number(value);
  return year >= 1950 && year <= MAX_YEAR ? year : undefined;
}

/**
 * Parses URL query params into filters. Invalid individual values are ignored
 * (fall back to "no filter" / best_buy) instead of breaking the page.
 */
export function parseSearchFilters(raw: RawSearchParams): SearchFilters {
  const pick = (key: string) => firstValue(raw[key]);

  // Universal quick search (?q=...) is parsed first; explicit filter params below override it.
  const quickRaw = pick("q");
  const quick = quickRaw && quickRaw.trim() !== "" ? parseQuickSearch(quickRaw) : null;
  const base: SearchFilters = quick ? { ...quick.filters } : { style: "best_buy" };

  const parsed = searchQuerySchema.safeParse({
    budzet: pick("budzet"),
    maxks: pick("maxks"),
    gorivo: pick("gorivo"),
    menjac: pick("menjac"),
    karoserija: pick("karoserija"),
    od: pick("od"),
    dogodine: pick("dogodine"),
    stil: pick("stil"),
  });

  const data = parsed.success ? parsed.data : {};

  const maxBudget = typeof data.budzet === "number" ? data.budzet : undefined;
  const maxHp = typeof data.maxks === "number" ? data.maxks : undefined;
  const fuel = data.gorivo as Fuel | undefined;
  const gearbox = data.menjac as Gearbox | undefined;
  const body = data.karoserija as Body | undefined;
  const minYear = typeof data.od === "number" ? data.od : undefined;
  const maxYear = typeof data.dogodine === "number" ? data.dogodine : undefined;
  const style = data.stil as Style | undefined;

  return {
    ...base,
    ...(maxBudget !== undefined ? { maxBudget } : {}),
    ...(maxHp !== undefined ? { maxHp } : {}),
    ...(fuel !== undefined ? { fuel } : {}),
    ...(gearbox !== undefined ? { gearbox } : {}),
    ...(body !== undefined ? { body } : {}),
    ...(minYear !== undefined ? { minYear } : {}),
    ...(maxYear !== undefined ? { maxYear } : {}),
    ...(style !== undefined ? { style } : {}),
  };
}

export function hasActiveHardFilters(filters: SearchFilters): boolean {
  return (
    filters.maxBudget !== undefined ||
    filters.maxHp !== undefined ||
    filters.fuel !== undefined ||
    filters.gearbox !== undefined ||
    filters.body !== undefined ||
    filters.minYear !== undefined ||
    filters.maxYear !== undefined ||
    Boolean(filters.text)
  );
}
