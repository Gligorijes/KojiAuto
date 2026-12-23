import type { Body, Fuel, Gearbox, Style } from "./domain";
import { formatEur } from "./format";
import { bodyLabel, fuelLabel, gearboxLabel, styleLabel } from "./labels";
import type { CarSnapshot, SearchFilters, VariantSnapshot } from "./ranking";

/**
 * Universal quick search: turns free-form Serbian queries like
 *   "golf dizel 2016 do 12000"
 *   "pezo 308 karavan automatik"
 *   "porodicni hibrid do 15k"
 * into the existing hard filters + free-text vehicle terms. Text terms are
 * matched against make/model/generation/engine with aliases and tolerating typos.
 *
 * Anything we do not understand stays as text; if no vehicle matches, the home
 * page falls back to the parsed filters so the buyer still gets results.
 */

const STOPWORDS = new Set([
  "auto",
  "automobil",
  "automobila",
  "automobile",
  "polovan",
  "polovni",
  "polovno",
  "polovnjaka",
  "polovnjak",
  "trazim",
  "trazite",
  "nadji",
  "nadji",
  "mi",
  "treba",
  "za",
  "sa",
  "je",
  "su",
  "i",
  "ili",
  "na",
  "u",
  "od",
  "do",
  "ispod",
  "preko",
  "iznad",
  "maks",
  "max",
  "najvise",
  "budzet",
  "budget",
  "limit",
  "ks",
  "kw",
  "konja",
  "snaga",
  "snage",
  "godiste",
  "godista",
  "godina",
  "godine",
  "auti",
  "kola",
  "vise",
  "manje",
  "ne",
  "sta",
  "bilo",
  "kako",
  "da",
  "li",
  "se",
  "koji",
  "koja",
  "koje",
  "sve",
  "jedan",
  "neki",
  "neka",
  "sa",
  "kod",
  "oko",
  "do",
  "evra",
  "eura",
  "eur",
  "dinara",
  "din",
  "menjac",
  "motor",
  "gorivo",
  "karoserija",
  "km",
]);

const LIMIT_WORDS = new Set([
  "do",
  "ispod",
  "max",
  "maks",
  "najvise",
  "budzet",
  "budget",
  "limit",
  "manje",
  "<=",
  "<",
]);

const MAKE_ALIASES: Record<string, string[]> = {
  volkswagen: ["vw", "folksvagen", "volksvagen", "voksvagen"],
  skoda: ["skoda"],
  renault: ["reno"],
  peugeot: ["pezo"],
  toyota: ["tojota"],
  hyundai: ["hajundai"],
  bmw: ["bmv"],
  dacia: ["dacija", "datsia"],
  citroen: ["sitroen"],
};

const MODEL_ALIASES: Record<string, string[]> = {
  golf: ["7", "sedmica"],
  octavia: ["oktavija", "octavija"],
  clio: ["klio"],
  focus: ["fokus"],
  yaris: ["jaris"],
  tucson: ["tuson", "tukson"],
  "serija 3": ["trojka", "3"],
  duster: ["daster"],
  passat: ["pasat"],
  megane: ["megan"],
  "xsara picasso": ["pikaso"],
  corsa: ["korsa"],
  vectra: ["vektra"],
  corolla: ["korola"],
  prius: ["prijus"],
  civic: ["civik"],
  "cr-v": ["crv"],
};

const ROMAN_NUMBERS: Record<string, string> = {
  i: "1",
  ii: "2",
  iii: "3",
  iv: "4",
  v: "5",
  vi: "6",
  vii: "7",
  viii: "8",
  ix: "9",
  x: "10",
};

const MAX_YEAR = new Date().getFullYear() + 1;

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "dj")
    .replace(/[–—]/g, "-")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9.,\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanToken(token: string): string {
  return token.replace(/^[,.;:!?()\-]+|[,.;:!?()\-]+$/g, "");
}

function parseAmount(token: string): number | null {
  const t = token.trim();
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) {
    const value = Number(t.replace(/[.,]/g, ""));
    return Number.isFinite(value) ? value : null;
  }
  if (/^\d+[kc]$/.test(t)) {
    const value = Number(t.slice(0, -1));
    return Number.isFinite(value) ? value * 1000 : null;
  }
  if (/^\d+[.,]\d+[kc]$/.test(t)) {
    const value = Number(t.slice(0, -1).replace(",", "."));
    return Number.isFinite(value) ? Math.round(value * 1000) : null;
  }
  if (/^\d+([.,]\d+)?$/.test(t)) {
    const value = Number(t.replace(",", "."));
    return Number.isFinite(value) ? value : null;
  }
  return null;
}

/** Parses compact year ranges like "2000-2010" or "2000.-2010." (first year must not exceed the second). */
function parseYearRange(token: string): [number, number] | null {
  const match = /^(\d{4})\.?-(\d{4})\.?$/.exec(token);
  if (!match) return null;
  const from = match[1] ?? "";
  const to = match[2] ?? "";
  if (!looksLikeYear(from) || !looksLikeYear(to)) return null;
  const fromYear = Number(from);
  const toYear = Number(to);
  return fromYear <= toYear ? [fromYear, toYear] : null;
}

function parsePower(token: string): number | null {
  const match = /^(\d+)(ks|konja)$/.exec(token);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function looksLikeYear(token: string): boolean {
  if (!/^(19|20)\d{2}$/.test(token)) return false;
  const year = Number(token);
  return year >= 1990 && year <= MAX_YEAR;
}

function fuelFromToken(token: string): Fuel | null {
  if (token.startsWith("benzin")) return "petrol";
  if (token.startsWith("dizel")) return "diesel";
  if (token.startsWith("hibrid")) return "hybrid";
  if (token === "tng" || token === "lpg" || token === "plin" || token === "gas") return "lpg";
  if (token.startsWith("elektric") || token === "struja" || token === "ev") return "electric";
  return null;
}

function gearboxFromToken(token: string): Gearbox | null {
  if (token.startsWith("automat")) return "automatic";
  if (token.startsWith("manuel") || token === "manual") return "manual";
  return null;
}

function bodyFromToken(token: string): Body | null {
  if (["hecbek", "hatchback", "hatch", "hecbeka"].includes(token)) return "hatchback";
  if (["sedan", "limuzina", "limuzinu"].includes(token)) return "sedan";
  if (["karavan", "karavana", "wagon", "karavanski"].includes(token)) return "wagon";
  if (["suv", "dzip", "terenac", "terenca", "krosover", "crossover"].includes(token)) return "suv";
  if (["monovolumen", "mpv", "minivan"].includes(token)) return "mpv";
  if (["kupe", "coupe"].includes(token)) return "coupe";
  return null;
}

function styleFromToken(token: string): Style | null {
  if (token.startsWith("najbolj") || token === "preporuka" || token === "best") return "best_buy";
  if (
    token.startsWith("sportsk") ||
    token === "sport" ||
    token.startsWith("brz") ||
    token === "performanse" ||
    token === "jak" ||
    token === "jaka" ||
    token === "jako" ||
    token === "snazan" ||
    token === "snazna"
  ) {
    return "sporty";
  }
  if (token.startsWith("porodic") || token.startsWith("famil")) return "family";
  if (token.startsWith("gradsk") || token === "grad" || token === "city" || token === "urban") {
    return "city";
  }
  if (
    token.startsWith("ekonomic") ||
    token.startsWith("stedlj") ||
    token.startsWith("jeftin") ||
    token === "usteda" ||
    token === "economical"
  ) {
    return "economical";
  }
  return null;
}

export type QuickSearchResult = {
  filters: SearchFilters;
  /** Human-readable labels for the parts of the query that were understood. */
  recognized: string[];
  /** Leftover text terms that are matched against car make/model/generation/engine. */
  textTokens: string[];
};

/** Parses a free-form query into hard filters plus leftover vehicle text terms. */
export function parseQuickSearch(input: string): QuickSearchResult {
  const tokens = normalizeText(input).split(" ").filter(Boolean);

  let maxBudget: number | undefined;
  let maxHp: number | undefined;
  let fuel: Fuel | undefined;
  let gearbox: Gearbox | undefined;
  let body: Body | undefined;
  let style: Style | undefined;
  let minYear: number | undefined;
  let maxYear: number | undefined;
  const textTokens: string[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = cleanToken(tokens[i] ?? "");
    if (!token) continue;

    const yearRange = parseYearRange(token);
    if (yearRange) {
      minYear = Math.max(minYear ?? 0, yearRange[0]);
      maxYear = Math.min(maxYear ?? Number.POSITIVE_INFINITY, yearRange[1]);
      continue;
    }

    if (looksLikeYear(token)) {
      const year = Number(token);
      minYear = Math.max(minYear ?? 0, year);
      continue;
    }

    if (LIMIT_WORDS.has(token)) {
      const next = cleanToken(tokens[i + 1] ?? "");
      const afterNextRaw = tokens[i + 2] ?? "";
      const afterNext = cleanToken(afterNextRaw);

      const packedPower = parsePower(next);
      const separatedPower =
        /^\d+([.,]\d+)?$/.test(next) && (afterNext === "ks" || afterNext === "konja")
          ? parseAmount(next)
          : null;
      const power = packedPower ?? separatedPower;
      if (power !== null && power >= 30 && power <= 2000) {
        maxHp = Math.min(maxHp ?? Number.POSITIVE_INFINITY, Math.round(power));
        i += packedPower !== null ? 1 : 2;
        continue;
      }

      const amount = parseAmount(next);
      if (looksLikeYear(next) && !["evra", "eura", "eur", "dinara", "din"].includes(afterNext)) {
        maxYear = Math.min(maxYear ?? Number.POSITIVE_INFINITY, Number(next));
        i += 1;
        continue;
      }
      if (amount !== null && amount >= 500) {
        maxBudget = Math.min(maxBudget ?? Number.POSITIVE_INFINITY, Math.round(amount));
        i += 1;
        const currencyNext = (tokens[i + 1] ?? "").toLowerCase();
        if (["evra", "eura", "eur", "dinara", "din"].includes(currencyNext)) i += 1;
        continue;
      }
      // Dangling "do"/"max" without a usable number: ignore it.
      continue;
    }

    const parsedFuel = fuelFromToken(token);
    if (parsedFuel) {
      fuel = parsedFuel;
      continue;
    }
    const parsedGearbox = gearboxFromToken(token);
    if (parsedGearbox) {
      gearbox = parsedGearbox;
      continue;
    }
    const parsedBody = bodyFromToken(token);
    if (parsedBody) {
      body = parsedBody;
      continue;
    }
    const parsedStyle = styleFromToken(token);
    if (parsedStyle) {
      style = parsedStyle;
      continue;
    }

    // Standalone "150ks" carries power info but we only have a max-hp filter; ignore it politely.
    if (parsePower(token) !== null) continue;

    const amount = parseAmount(token);
    if (amount !== null && amount >= 1000 && amount <= 5_000_000) {
      maxBudget = Math.min(maxBudget ?? Number.POSITIVE_INFINITY, Math.round(amount));
      continue;
    }

    if (STOPWORDS.has(token)) continue;
    if (/^\d+$/.test(token) && Number(token) > MAX_YEAR) continue;

    textTokens.push(token);
  }

  const text = textTokens.length > 0 ? textTokens.join(" ") : undefined;
  const filters: SearchFilters = {
    style: style ?? "best_buy",
    ...(maxBudget !== undefined ? { maxBudget } : {}),
    ...(maxHp !== undefined ? { maxHp } : {}),
    ...(fuel !== undefined ? { fuel } : {}),
    ...(gearbox !== undefined ? { gearbox } : {}),
    ...(body !== undefined ? { body } : {}),
    ...(minYear !== undefined ? { minYear } : {}),
    ...(maxYear !== undefined ? { maxYear } : {}),
    ...(text !== undefined ? { text } : {}),
  };

  const recognized: string[] = [];
  if (text) recognized.push(`tekst: „${text}“`);
  if (fuel) recognized.push(fuelLabel(fuel));
  if (gearbox) recognized.push(gearboxLabel(gearbox));
  if (body) recognized.push(bodyLabel(body));
  if (minYear !== undefined && maxYear !== undefined) {
    recognized.push(`${minYear}–${maxYear}.`);
  } else if (minYear !== undefined) {
    recognized.push(`od ${minYear}.`);
  } else if (maxYear !== undefined) {
    recognized.push(`do ${maxYear}.`);
  }
  if (maxHp !== undefined) recognized.push(`do ${maxHp} ks`);
  if (maxBudget !== undefined) recognized.push(`do ${formatEur(maxBudget)}`);
  if (style) recognized.push(styleLabel(style));

  return { filters, recognized, textTokens };
}

/* -------------------------- free-text vehicle match ------------------------ */

function romanAlias(generation: string): string[] {
  const aliases: string[] = [];
  for (const match of generation.toLowerCase().matchAll(/\b([ivx]+)\b/g)) {
    const mapped = ROMAN_NUMBERS[match[1] ?? ""];
    if (mapped) aliases.push(mapped);
  }
  return aliases;
}

function displacementAliases(engine: string): string[] {
  const aliases: string[] = [];
  for (const token of normalizeText(engine).split(" ")) {
    if (/^\d\.\d$/.test(token)) aliases.push(token.replace(".", ""));
  }
  return aliases;
}

export function buildVehicleSearchWords(car: CarSnapshot, variant: VariantSnapshot): string[] {
  const normalizedMake = normalizeText(car.make);
  const normalizedModel = normalizeText(car.model);
  const raw = [
    car.make,
    car.model,
    car.generation,
    romanAlias(car.generation).join(" "),
    variant.engine,
    displacementAliases(variant.engine).join(" "),
    ...(MAKE_ALIASES[normalizedMake] ?? []),
    ...(MODEL_ALIASES[normalizedModel] ?? []),
  ].join(" ");

  const words = normalizeText(raw).split(" ").map(cleanToken).filter(Boolean);
  return [...new Set(words)];
}

function withinDistance(a: string, b: string, maxDistance: number): boolean {
  if (Math.abs(a.length - b.length) > maxDistance) return false;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i, ...Array.from({ length: b.length }, () => 0)];
    let rowMin = current[0] ?? 0;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
      current[j] = value;
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > maxDistance) return false;
    previous = current;
  }
  return (previous[b.length] ?? maxDistance + 1) <= maxDistance;
}

function tokenMatchesWord(token: string, word: string): boolean {
  if (word === token) return true;
  if (token.length <= 2 || word.length <= 2) return false;
  if (word.includes(token) || token.includes(word)) return true;
  const maxDistance = token.length <= 4 ? 1 : token.length <= 7 ? 1 : 2;
  return withinDistance(token, word, maxDistance);
}

/** True when every term in `text` matches the car/variant (aliases + small typos allowed). */
export function matchesTextQuery(car: CarSnapshot, variant: VariantSnapshot, text: string): boolean {
  const terms = normalizeText(text)
    .split(" ")
    .map(cleanToken)
    .filter((token) => token.length > 0 && !STOPWORDS.has(token));
  if (terms.length === 0) return true;

  const words = buildVehicleSearchWords(car, variant);
  return terms.every((term) => words.some((word) => tokenMatchesWord(term, word)));
}
