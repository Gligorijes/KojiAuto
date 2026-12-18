import { describe, expect, it } from "vitest";
import { DAY_MS } from "./domain";
import type { PriceSnapshot } from "./price-source";
import { matchesTextQuery, parseQuickSearch } from "./quick-search";
import {
  searchCarsWithFallback,
  type CarSnapshot,
  type VariantSnapshot,
} from "./ranking";
import { parseSearchFilters } from "./search-filters";

const NOW = new Date("2026-12-17T12:00:00.000Z");

let seq = 0;
function price(variantId: string, medianEur: number): PriceSnapshot {
  return {
    id: `p-${++seq}`,
    variantId,
    modelYear: 2018,
    minEur: Math.round(medianEur * 0.9),
    medianEur,
    maxEur: Math.round(medianEur * 1.1),
    adsCount: 10,
    source: "Test",
    sourceUrl: "https://example.com/cena",
    region: null,
    date: new Date(NOW.getTime() - 5 * DAY_MS),
    isDemo: false,
    createdAt: new Date(NOW.getTime() - 5 * DAY_MS),
  };
}

function variant(id: string, engine: string, overrides: Partial<VariantSnapshot> = {}): VariantSnapshot {
  return {
    id,
    engine,
    fuel: "diesel",
    hp: 115,
    gearbox: "manual",
    body: "hatchback",
    weightKg: 1300,
    zeroTo100Sec: 10.5,
    consumptionL100km: 4.2,
    safetyRating: 5,
    equipment: "Klima; Tempomat; Parking senzori; Multimedija; Senzor za kišu; LED",
    isDemo: false,
    sourceUrl: "https://example.com/v",
    prices: [price(id, 10000)],
    reviews: [],
    issues: [],
    ...overrides,
  };
}

function car(
  make: string,
  model: string,
  generation: string,
  variants: VariantSnapshot[],
): CarSnapshot {
  return {
    id: `${make}-${model}`,
    make,
    model,
    generation,
    productionFrom: 2012,
    productionTo: 2020,
    isDemo: false,
    sourceUrl: "https://example.com/model",
    variants,
  };
}

const golf = car("Volkswagen", "Golf", "VII (Mk7)", [
  variant("golf-tdi", "1.6 TDI"),
  variant("golf-gti", "2.0 TSI GTI", { fuel: "petrol", hp: 230 }),
]);
// Give the GTI its own price object (same helper, different variant id).
golf.variants[1]!.prices = [price("golf-gti", 18000)];
const peugeot = car("Peugeot", "308", "II (T9)", [
  variant("p308", "1.2 PureTech", { fuel: "petrol", gearbox: "automatic", hp: 130 }),
]);
const octavia = car("Škoda", "Octavia", "III (Mk3)", [variant("oct-tdi", "1.6 TDI")]);
const bmw = car("BMW", "Serija 3", "F30", [
  variant("bmw-320d", "2.0d (320d)", { hp: 190, gearbox: "automatic" }),
]);
const dataset = [golf, peugeot, octavia, bmw];

describe("brza pretraga — parser upita", () => {
  it("prepoznaje model, gorivo, godište i budžet", () => {
    const result = parseQuickSearch("golf dizel 2016 do 12000");
    expect(result.filters).toMatchObject({
      style: "best_buy",
      fuel: "diesel",
      minYear: 2016,
      maxBudget: 12000,
      text: "golf",
    });
    expect(result.recognized).toContain("Dizel");
    expect(result.recognized).toContain("od 2016.");
    expect(result.recognized).toContain("do 12.000 €");
    expect(result.recognized).toContain("tekst: „golf“");
  });

  it("prepoznaje stil, karoseriju, godište i izostavlja srpske stop-reči", () => {
    const result = parseQuickSearch("tražim auto za porodicu, karavan od 2016. godine");
    expect(result.filters).toMatchObject({ style: "family", body: "wagon", minYear: 2016 });
    expect(result.filters.text).toBeUndefined();
    expect(result.textTokens).toEqual([]);
  });

  it("prepoznaje marku/model kao tekst, automatik, godinu i '15k' budžet", () => {
    const result = parseQuickSearch("pezo 308 automatik 2017 do 15k");
    expect(result.filters).toMatchObject({
      gearbox: "automatic",
      minYear: 2017,
      maxBudget: 15000,
      text: "pezo 308",
    });
  });

  it("razlikuje 'do 150 ks' (max snaga) od budžeta", () => {
    const result = parseQuickSearch("benzin do 150 ks");
    expect(result.filters.maxHp).toBe(150);
    expect(result.filters.maxBudget).toBeUndefined();
    expect(result.filters.fuel).toBe("petrol");
    expect(parseQuickSearch("do 150ks auto").filters.maxHp).toBe(150);
  });

  it("podržava zapetu/tačku u iznosu, 'evra', '12k' i pojedinačan veliki broj kao budžet", () => {
    expect(parseQuickSearch("do 12.000 evra").filters.maxBudget).toBe(12000);
    expect(parseQuickSearch("auto 9,5k").filters.maxBudget).toBe(9500);
    expect(parseQuickSearch("do 2015").filters.maxBudget).toBe(2015);
    expect(parseQuickSearch("8500").filters.maxBudget).toBe(8500);
  });

  it("prepoznaje sinonime za gorivo, menjač, karoseriju i stil", () => {
    expect(parseQuickSearch("dizelaš").filters.fuel).toBe("diesel");
    expect(parseQuickSearch("benzinac").filters.fuel).toBe("petrol");
    expect(parseQuickSearch("tng plin").filters.fuel).toBe("lpg");
    expect(parseQuickSearch("električni auto").filters.fuel).toBe("electric");
    expect(parseQuickSearch("manual").filters.gearbox).toBe("manual");
    expect(parseQuickSearch("terenca").filters.body).toBe("suv");
    expect(parseQuickSearch("limuzina").filters.body).toBe("sedan");
    expect(parseQuickSearch("jeftin auto").filters.style).toBe("economical");
    expect(parseQuickSearch("gradski auto").filters.style).toBe("city");
    expect(parseQuickSearch("sportski auto").filters.style).toBe("sporty");
  });

  it("prazan ili besmislen upit ne pada i ne izmišlja filtere", () => {
    expect(parseQuickSearch("").filters).toEqual({ style: "best_buy" });
    const gibberish = parseQuickSearch("asdfgh qwertz");
    expect(gibberish.filters).toEqual({ style: "best_buy", text: "asdfgh qwertz" });
  });
});

describe("brza pretraga — uparivanje vozila (aliases, tipfeleri, inženjering)", () => {
  const golfTdi = golf.variants[0]!;
  const golfGti = golf.variants[1]!;
  const p308 = peugeot.variants[0]!;
  const oct = octavia.variants[0]!;
  const bmw320 = bmw.variants[0]!;

  it("prepoznaje golf 7, golf 1.6 tdi, skraćeni '16' i tipfeler 'gof'", () => {
    expect(matchesTextQuery(golf, golfTdi, "golf 7")).toBe(true);
    expect(matchesTextQuery(golf, golfGti, "golf 7")).toBe(true);
    expect(matchesTextQuery(golf, golfTdi, "golf 7 16 tdi")).toBe(true);
    expect(matchesTextQuery(golf, golfGti, "golf 7 16 tdi")).toBe(false);
    expect(matchesTextQuery(golf, golfTdi, "gof 7")).toBe(true);
    expect(matchesTextQuery(golf, golfTdi, "golf 1.6")).toBe(true);
  });

  it("prepoznaje alias-e marki i modela (pezo, oktavija, bmv 320)", () => {
    expect(matchesTextQuery(peugeot, p308, "pezo 308")).toBe(true);
    expect(matchesTextQuery(octavia, oct, "oktavija")).toBe(true);
    expect(matchesTextQuery(octavia, oct, "skoda oktavija")).toBe(true);
    expect(matchesTextQuery(bmw, bmw320, "bmw 320d")).toBe(true);
    expect(matchesTextQuery(bmw, bmw320, "bmv 320")).toBe(true);
    expect(matchesTextQuery(bmw, bmw320, "bmw serija 3")).toBe(true);
  });

  it("ne prepoznaje nepostojeće marke i pogrešan model", () => {
    expect(matchesTextQuery(golf, golfTdi, "mercedes")).toBe(false);
    expect(matchesTextQuery(golf, golfTdi, "golf 99")).toBe(false);
  });
});

describe("brza pretraga — filteri, fallback i URL", () => {
  it("tekstualni deo sužava listu bez fallback-a", () => {
    const outcome = searchCarsWithFallback(
      dataset,
      { style: "best_buy", text: "golf" },
      NOW,
    );
    expect(outcome.results.map((result) => result.variant.id).sort()).toEqual([
      "golf-gti",
      "golf-tdi",
    ]);
    expect(outcome.fallbackUsed).toBe(false);
  });

  it("kada tekst nema poklapanja, uklanja samo tekst i prikazuje rezultate za ostale filtere", () => {
    const outcome = searchCarsWithFallback(
      dataset,
      { style: "best_buy", fuel: "diesel", text: "mercedes" },
      NOW,
    );
    expect(outcome.fallbackUsed).toBe(true);
    expect(outcome.results.map((result) => result.variant.id).sort()).toEqual([
      "bmw-320d",
      "golf-tdi",
      "oct-tdi",
    ]);
  });

  it("bez tekstualnog dela nema fallback-a čak i kada filteri ne daju rezultate", () => {
    const outcome = searchCarsWithFallback(
      dataset,
      { style: "best_buy", fuel: "electric" },
      NOW,
    );
    expect(outcome.results).toEqual([]);
    expect(outcome.fallbackUsed).toBe(false);
  });

  it("URL q se parsira u filtere, a eksplicitni parametri imaju prednost", () => {
    const onlyQuick = parseSearchFilters({ q: "golf dizel do 12000" });
    expect(onlyQuick).toMatchObject({
      text: "golf",
      fuel: "diesel",
      maxBudget: 12000,
      style: "best_buy",
    });

    const overridden = parseSearchFilters({
      q: "golf dizel do 12000",
      budzet: "10000",
      stil: "sporty",
    });
    expect(overridden).toMatchObject({
      text: "golf",
      fuel: "diesel",
      maxBudget: 10000,
      style: "sporty",
    });
  });

  it("ceo tok: 'pezo 308 automatik 2017 do 15k' pronalazi Peugeot 308", () => {
    const filters = parseSearchFilters({ q: "pezo 308 automatik 2017 do 15k" });
    const outcome = searchCarsWithFallback(dataset, filters, NOW);
    expect(outcome.results.map((result) => result.variant.id)).toEqual(["p308"]);
    expect(outcome.fallbackUsed).toBe(false);
  });
});
