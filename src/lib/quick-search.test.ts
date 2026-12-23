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
function price(variantId: string, medianEur: number, modelYear = 2018): PriceSnapshot {
  return {
    id: `p-${++seq}`,
    variantId,
    modelYear,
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

const passat = car("Volkswagen", "Passat", "B6", [variant("passat-tdi", "2.0 TDI")]);
const megane = car("Renault", "Megane", "II", [
  variant("megane-dci", "1.5 dCi", { hp: 85 }),
]);
const picasso = car("Citroen", "Xsara Picasso", "I", [
  variant("picasso-hdi", "1.6 HDi", { hp: 92 }),
]);
const mondeo = car("Ford", "Mondeo", "III", [variant("mondeo-tdci", "2.0 TDCi")]);
const corsa = car("Opel", "Corsa", "C", [variant("corsa-cdti", "1.3 CDTi", { hp: 70 })]);
const vectra = car("Opel", "Vectra", "C", [variant("vectra-cdti", "1.9 CDTi", { hp: 120 })]);
const corolla = car("Toyota", "Corolla", "IX (E120)", [
  variant("corolla-vvti", "1.4 VVT-i", { hp: 97 }),
]);
const prius = car("Toyota", "Prius", "II (XW20)", [
  variant("prius-hybrid", "1.5 Hybrid", { fuel: "hybrid", hp: 112, gearbox: "automatic" }),
]);
const civic = car("Honda", "Civic", "VIII (FK)", [variant("civic-ivtec", "1.8 i-VTEC", { hp: 140 })]);
const crv = car("Honda", "CR-V", "II", [variant("crv-ictdi", "2.2 i-CTDi", { hp: 140, body: "suv" })]);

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
    expect(parseQuickSearch("do 12000").filters.maxBudget).toBe(12000);
    expect(parseQuickSearch("8500").filters.maxBudget).toBe(8500);
    expect(parseQuickSearch("do 2015 evra").filters.maxBudget).toBe(2015);
  });

  it("prepoznaje 'do 2015' kao godište, a ne kao budžet", () => {
    const result = parseQuickSearch("do 2015");
    expect(result.filters).toMatchObject({ maxYear: 2015 });
    expect(result.filters.maxBudget).toBeUndefined();
    expect(result.filters.minYear).toBeUndefined();
    expect(result.recognized).toContain("do 2015.");
  });

  it("prepoznaje raspon godišta: 2000-2010, 2000–2010, 2000 do 2010 i od 2000 do 2010", () => {
    for (const query of ["2000-2010", "2000–2010", "2000.-2010.", "2000 do 2010", "od 2000 do 2010"]) {
      const result = parseQuickSearch(query);
      expect(result.filters, query).toMatchObject({ minYear: 2000, maxYear: 2010 });
      expect(result.filters.text, query).toBeUndefined();
      expect(result.filters.maxBudget, query).toBeUndefined();
      expect(result.recognized, query).toContain("2000–2010.");
    }

    const withFilters = parseQuickSearch("dizel karavan 2000-2010 do 5000");
    expect(withFilters.filters).toMatchObject({
      fuel: "diesel",
      body: "wagon",
      minYear: 2000,
      maxYear: 2010,
      maxBudget: 5000,
    });
    expect(withFilters.filters.text).toBeUndefined();

    const classicWords = parseQuickSearch("polovni auti 2000 do 2010");
    expect(classicWords.filters).toMatchObject({ minYear: 2000, maxYear: 2010 });
    expect(classicWords.filters.text).toBeUndefined();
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

  it("prepoznaje modele iz perioda 2000–2010 i njihove alias-e", () => {
    expect(matchesTextQuery(passat, passat.variants[0]!, "pasat b6")).toBe(true);
    expect(matchesTextQuery(megane, megane.variants[0]!, "megan 2")).toBe(true);
    expect(matchesTextQuery(picasso, picasso.variants[0]!, "sitroen pikaso")).toBe(true);
    expect(matchesTextQuery(mondeo, mondeo.variants[0]!, "ford mondeo 2.0 tdci")).toBe(true);
    expect(matchesTextQuery(corsa, corsa.variants[0]!, "opel korsa")).toBe(true);
    expect(matchesTextQuery(vectra, vectra.variants[0]!, "opel vektra c")).toBe(true);
    expect(matchesTextQuery(corolla, corolla.variants[0]!, "tojota korola 9")).toBe(true);
    expect(matchesTextQuery(prius, prius.variants[0]!, "prijus hibrid")).toBe(true);
    expect(matchesTextQuery(civic, civic.variants[0]!, "honda civik 8")).toBe(true);
    expect(matchesTextQuery(crv, crv.variants[0]!, "honda crv 2")).toBe(true);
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

  it("godišnji raspon iz upita i URL-a filtrira kandidate na izabrane godine", () => {
    const oldTimer = variant("oldtimer", "1.6", {
      prices: [price("oldtimer", 3500, 2004), price("oldtimer", 5200, 2008)],
    });
    const newer = variant("newer", "1.6", { prices: [price("newer", 9000, 2016)] });
    const rangeDataset = [car("Test", "Model", "I", [oldTimer, newer])];

    const parsed = parseSearchFilters({ q: "auti 2000-2010 do 4500" });
    expect(parsed).toMatchObject({ minYear: 2000, maxYear: 2010, maxBudget: 4500 });
    const outcome = searchCarsWithFallback(rangeDataset, parsed, NOW);
    expect(outcome.results.map((result) => result.variant.id)).toEqual(["oldtimer"]);
    expect(outcome.results[0]?.selectedYear).toBe(2004);

    const explicit = parseSearchFilters({ q: "auti 2000-2010", dogodine: "2006" });
    expect(explicit).toMatchObject({ minYear: 2000, maxYear: 2006 });
    const onlyOld = searchCarsWithFallback(rangeDataset, explicit, NOW);
    expect(onlyOld.results.map((result) => result.variant.id)).toEqual(["oldtimer"]);
    expect(onlyOld.results[0]?.selectedYear).toBe(2004);
  });
});
