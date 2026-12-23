import { describe, expect, it } from "vitest";
import { DAY_MS, OUTDATED_PRICE_AFTER_DAYS, STYLES, type RatingKey, type Style } from "./domain";
import type { PriceSnapshot } from "./price-source";
import {
  bayesianEstimate,
  buildCandidates,
  buildValueBenchmark,
  collectAvailableYears,
  isPriceOutdated,
  latestPriceByYear,
  performanceScore,
  rankCandidates,
  reliabilityScore,
  runningCostsScore,
  safetyEquipmentScore,
  scoreSelection,
  searchCars,
  sortIssues,
  summarizeOwnerRatings,
  type CarSnapshot,
  type IssueSnapshot,
  type ReviewSnapshot,
  type VariantSnapshot,
} from "./ranking";
import { RANKING_PARAMS, SCORE_COMPONENTS, STYLE_WEIGHTS } from "./ranking-config";

const NOW = new Date("2026-12-17T12:00:00.000Z");
const daysBefore = (days: number): Date => new Date(NOW.getTime() - days * DAY_MS);

let sequence = 0;
const nextId = (prefix: string): string => `${prefix}-${++sequence}`;

function makePrice(
  variantId: string,
  modelYear: number,
  medianEur: number,
  overrides: Partial<PriceSnapshot> = {},
): PriceSnapshot {
  return {
    id: nextId("price"),
    variantId,
    modelYear,
    minEur: Math.round(medianEur * 0.88),
    medianEur,
    maxEur: Math.round(medianEur * 1.12),
    adsCount: 12,
    source: "Test izvor",
    sourceUrl: "https://example.com/cene",
    region: null,
    date: daysBefore(5),
    isDemo: false,
    createdAt: daysBefore(5),
    ...overrides,
  };
}

function makeReview(overrides: Partial<ReviewSnapshot> = {}): ReviewSnapshot {
  return {
    id: nextId("review"),
    author: "Test Vlasnik",
    reliability: 4,
    runningCosts: 4,
    comfort: 4,
    performance: 4,
    partsAvailability: 4,
    text: "Ovo je originalni test osvrt sa dovoljno znakova za validaciju.",
    mileage: 150000,
    monthsOwned: 24,
    isDemo: false,
    createdAt: daysBefore(10),
    ...overrides,
  };
}

function makeReviews(count: number, overrides: Partial<ReviewSnapshot> = {}): ReviewSnapshot[] {
  return Array.from({ length: count }, () => makeReview(overrides));
}

function makeIssue(overrides: Partial<IssueSnapshot> = {}): IssueSnapshot {
  return {
    id: nextId("issue"),
    variantId: null,
    title: "Test kvar",
    description: "Opis test kvara.",
    severity: "low",
    estimatedRepairCostEur: 100,
    sourceUrl: "https://example.com/kvar",
    isDemo: false,
    ...overrides,
  };
}

const FULL_EQUIPMENT = "Klima; Tempomat; Parking senzori; Multimedija; Senzor za kišu; LED svetla";

function makeVariant(id: string, overrides: Partial<VariantSnapshot> = {}): VariantSnapshot {
  return {
    id,
    engine: `Motor ${id}`,
    fuel: "diesel",
    hp: 115,
    gearbox: "manual",
    body: "hatchback",
    weightKg: 1300,
    zeroTo100Sec: 10.5,
    consumptionL100km: 4.1,
    safetyRating: 5,
    equipment: FULL_EQUIPMENT,
    isDemo: false,
    sourceUrl: "https://example.com/varijanta",
    prices: [makePrice(id, 2018, 10000)],
    reviews: [],
    issues: [],
    ...overrides,
  };
}

function makeCar(id: string, variants: VariantSnapshot[]): CarSnapshot {
  return {
    id,
    make: "Test",
    model: id,
    generation: "I",
    productionFrom: 2012,
    productionTo: 2020,
    isDemo: false,
    sourceUrl: "https://example.com/model",
    variants,
  };
}

const ALL_FIVES = {
  reliability: 5,
  runningCosts: 5,
  comfort: 5,
  performance: 5,
  partsAvailability: 5,
} satisfies Record<RatingKey, number>;

describe("ranking config", () => {
  it("drži sve pondere u jednom configu i svaki stil se sabira na 100", () => {
    expect(Object.keys(STYLE_WEIGHTS).sort()).toEqual([...STYLES].sort());
    for (const style of STYLES) {
      const sum = SCORE_COMPONENTS.reduce((total, component) => total + STYLE_WEIGHTS[style][component], 0);
      expect(sum).toBe(100);
      expect(SCORE_COMPONENTS.every((component) => STYLE_WEIGHTS[style][component] >= 0)).toBe(true);
    }

    expect(STYLE_WEIGHTS.best_buy).toMatchObject({
      reliability: 30,
      runningCosts: 25,
      value: 20,
      ownerRating: 15,
      safetyEquipment: 10,
    });
    expect(STYLE_WEIGHTS.sporty).toMatchObject({
      performance: 35,
      reliability: 25,
      ownerRating: 15,
      runningCosts: 15,
      value: 10,
    });

    const benefitSum = Object.values(RANKING_PARAMS.value.benefitWeights).reduce((a, b) => a + b, 0);
    expect(benefitSum).toBe(100);
  });
});

describe("hard filteri i budžet", () => {
  const eco = makeVariant("eco", {
    prices: [
      makePrice("eco", 2014, 9000),
      makePrice("eco", 2016, 11000),
      makePrice("eco", 2018, 13000),
    ],
  });
  const petrolSuv = makeVariant("petrol-suv", {
    fuel: "petrol",
    hp: 150,
    gearbox: "automatic",
    body: "suv",
    consumptionL100km: 7.1,
    prices: [makePrice("petrol-suv", 2015, 16000), makePrice("petrol-suv", 2018, 21000)],
  });
  const dieselWagon = makeVariant("diesel-wagon", {
    hp: 190,
    gearbox: "automatic",
    body: "wagon",
    prices: [makePrice("diesel-wagon", 2017, 17500)],
  });
  const dataset = [
    makeCar("eco-car", [eco]),
    makeCar("suv-car", [petrolSuv]),
    makeCar("wagon-car", [dieselWagon]),
  ];

  it("bez filtera bira najnovije godište za svaku varijantu", () => {
    const candidates = buildCandidates(dataset, { style: "best_buy" });
    expect(candidates).toHaveLength(3);
    expect(candidates.find((c) => c.variant.id === "eco")?.price.modelYear).toBe(2018);
    expect(candidates.find((c) => c.variant.id === "petrol-suv")?.price.modelYear).toBe(2018);
    expect(candidates.find((c) => c.variant.id === "diesel-wagon")?.price.modelYear).toBe(2017);
  });

  it("za budžet bira najnovije godište čija je medijana cene unutar budžeta", () => {
    const candidates = buildCandidates(dataset, { style: "best_buy", maxBudget: 12000 });
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.variant.id).toBe("eco");
    expect(candidates[0]?.price.modelYear).toBe(2016);
    expect(candidates[0]?.price.medianEur).toBe(11000);
  });

  it("poštuje minYear zajedno sa budžetom", () => {
    expect(buildCandidates(dataset, { style: "best_buy", maxBudget: 12000, minYear: 2017 })).toHaveLength(0);

    const candidates = buildCandidates(dataset, { style: "best_buy", minYear: 2017 });
    expect(candidates.map((c) => c.variant.id).sort()).toEqual(["diesel-wagon", "eco", "petrol-suv"]);
    expect(candidates.find((c) => c.variant.id === "eco")?.price.modelYear).toBe(2018);
  });

  it("poštuje maxYear i raspon godina (od–do)", () => {
    const capped = buildCandidates(dataset, { style: "best_buy", maxYear: 2016 });
    expect(capped.map((c) => c.variant.id).sort()).toEqual(["eco", "petrol-suv"]);
    expect(capped.find((c) => c.variant.id === "eco")?.price.modelYear).toBe(2016);
    expect(capped.find((c) => c.variant.id === "petrol-suv")?.price.modelYear).toBe(2015);

    expect(
      buildCandidates(dataset, { style: "best_buy", maxYear: 2014 }).map((c) => c.variant.id),
    ).toEqual(["eco"]);
    expect(
      buildCandidates(dataset, { style: "best_buy", maxYear: 2014 })[0]?.price.modelYear,
    ).toBe(2014);

    expect(
      buildCandidates(dataset, { style: "best_buy", minYear: 2015, maxYear: 2016 })
        .map((c) => c.variant.id)
        .sort(),
    ).toEqual(["eco", "petrol-suv"]);
    expect(
      buildCandidates(dataset, { style: "best_buy", maxBudget: 12000, maxYear: 2016 }).map(
        (c) => c.variant.id,
      ),
    ).toEqual(["eco"]);
    expect(
      buildCandidates(dataset, { style: "best_buy", minYear: 2018, maxYear: 2018 })
        .map((c) => c.variant.id)
        .sort(),
    ).toEqual(["eco", "petrol-suv"]);
  });

  it("gleda medijanu, a ne min ili max cenu za godište", () => {
    const cheapMinExpensiveMedian = makeVariant("median-test", {
      prices: [
        makePrice("median-test", 2018, 15000, { minEur: 5000, medianEur: 15000, maxEur: 16000 }),
      ],
    });
    const expensiveMinCheapMedian = makeVariant("median-test-2", {
      prices: [
        makePrice("median-test-2", 2018, 11500, { minEur: 14000, medianEur: 11500, maxEur: 16000 }),
      ],
    });
    const testDataset = [
      makeCar("a", [cheapMinExpensiveMedian]),
      makeCar("b", [expensiveMinCheapMedian]),
    ];

    const candidates = buildCandidates(testDataset, { style: "best_buy", maxBudget: 12000 });
    expect(candidates.map((c) => c.variant.id)).toEqual(["median-test-2"]);
  });

  it("primenjuje tvrde filtere na varijantu: max ks, gorivo, menjač, karoseriju", () => {
    expect(buildCandidates(dataset, { style: "best_buy", maxHp: 120 }).map((c) => c.variant.id)).toEqual([
      "eco",
    ]);
    expect(buildCandidates(dataset, { style: "best_buy", fuel: "petrol" }).map((c) => c.variant.id)).toEqual([
      "petrol-suv",
    ]);
    expect(
      buildCandidates(dataset, { style: "best_buy", gearbox: "automatic" })
        .map((c) => c.variant.id)
        .sort(),
    ).toEqual(["diesel-wagon", "petrol-suv"]);
    expect(buildCandidates(dataset, { style: "best_buy", body: "wagon" }).map((c) => c.variant.id)).toEqual([
      "diesel-wagon",
    ]);

    const combined = buildCandidates(dataset, {
      style: "best_buy",
      fuel: "diesel",
      gearbox: "manual",
      body: "hatchback",
      maxHp: 120,
      maxBudget: 10000,
      minYear: 2014,
    });
    expect(combined.map((c) => c.variant.id)).toEqual(["eco"]);
    expect(combined[0]?.price.modelYear).toBe(2014);
  });

  it("vraća sve dostupne godine za filter, od najnovije ka starijoj", () => {
    expect(collectAvailableYears(dataset)).toEqual([2018, 2017, 2016, 2015, 2014]);
  });
});

describe("cene, zastarelost i najnoviji snimci", () => {
  it("uzima najnoviji snimak za isto godište", () => {
    const prices = [
      makePrice("v1", 2018, 14000, { date: daysBefore(20), createdAt: daysBefore(20) }),
      makePrice("v1", 2018, 12500, {
        date: daysBefore(2),
        createdAt: daysBefore(2),
        minEur: 11500,
        maxEur: 13800,
      }),
      makePrice("v1", 2016, 10000, { date: daysBefore(3) }),
    ];

    const latest = latestPriceByYear(prices);
    expect(latest.get(2018)?.medianEur).toBe(12500);
    expect(latest.get(2016)?.medianEur).toBe(10000);
  });

  it("cenu stariju od 30 dana označava kao zastarelu, a tačno 30 dana ne", () => {
    const thresholdMs = OUTDATED_PRICE_AFTER_DAYS * DAY_MS;
    expect(isPriceOutdated(new Date(NOW.getTime() - thresholdMs), NOW)).toBe(false);
    expect(isPriceOutdated(new Date(NOW.getTime() - thresholdMs - 1), NOW)).toBe(true);
    expect(isPriceOutdated(daysBefore(31), NOW)).toBe(true);
    expect(isPriceOutdated(daysBefore(5), NOW)).toBe(false);
  });

  it("rezultat nosi oznaku zastarele cene i broj dana", () => {
    const old = makeVariant("old", {
      prices: [makePrice("old", 2018, 10000, { date: daysBefore(31), createdAt: daysBefore(31) })],
    });
    const fresh = makeVariant("fresh", {
      prices: [makePrice("fresh", 2018, 10000, { date: daysBefore(4), createdAt: daysBefore(4) })],
    });
    const results = rankCandidates(
      buildCandidates([makeCar("a", [old]), makeCar("b", [fresh])], { style: "best_buy" }),
      "best_buy",
      NOW,
    );

    const oldResult = results.find((r) => r.variant.id === "old");
    const freshResult = results.find((r) => r.variant.id === "fresh");
    expect(oldResult?.isOutdated).toBe(true);
    expect(oldResult?.priceAgeDays).toBe(31);
    expect(freshResult?.isOutdated).toBe(false);
    expect(freshResult?.priceAgeDays).toBe(4);
  });
});

describe("ocena vlasnika i ponderisani prosek", () => {
  it("koristi Bayesian ponderisani prosek: malo savršenih osvrta ne pobeđuje mnogo dobrih", () => {
    const fewPerfect = summarizeOwnerRatings(makeReviews(2, ALL_FIVES));
    const manyGood = summarizeOwnerRatings(makeReviews(8, { ...ALL_FIVES, reliability: 4, runningCosts: 4 }));

    expect(fewPerfect.hasEnoughData).toBe(false);
    expect(manyGood.hasEnoughData).toBe(true);
    expect(fewPerfect.overallAverage).toBe(5);
    expect(manyGood.overallAverage).toBeLessThan(5);
    expect(fewPerfect.weightedOverall).toBeLessThan(5);
    expect(fewPerfect.weightedScore).toBeLessThan(manyGood.weightedScore);
    expect(bayesianEstimate(2, 5)).toBeCloseTo((2 * 5 + 5 * 3.5) / 7, 6);
  });

  it("sa 0 osvrta vraća neutralnu ocenu i oznaku da nema dovoljno podataka", () => {
    const empty = summarizeOwnerRatings([]);
    expect(empty.count).toBe(0);
    expect(empty.averages).toBeNull();
    expect(empty.overallAverage).toBeNull();
    expect(empty.hasEnoughData).toBe(false);
    expect(empty.weightedOverall).toBe(RANKING_PARAMS.ownerRating.prior);
    expect(empty.weightedScore).toBe(62.5);
  });

  it("računa proseke po kategorijama i oznaku tačno na 5 osvrta", () => {
    const summary = summarizeOwnerRatings([
      makeReview({ reliability: 5, runningCosts: 3, comfort: 4, performance: 2, partsAvailability: 5 }),
      makeReview({ reliability: 3, runningCosts: 5, comfort: 2, performance: 4, partsAvailability: 5 }),
    ]);
    expect(summary.count).toBe(2);
    expect(summary.hasEnoughData).toBe(false);
    expect(summary.averages).toEqual({
      reliability: 4,
      runningCosts: 4,
      comfort: 3,
      performance: 3,
      partsAvailability: 5,
    });
    expect(summary.overallAverage).toBe(3.8);

    const five = summarizeOwnerRatings(makeReviews(5));
    expect(five.hasEnoughData).toBe(true);
  });

  it("automobil sa malo osvrta ne pobeđuje isti auto sa mnogo dobrih osvrta", () => {
    const few = makeVariant("few", { reviews: makeReviews(2, ALL_FIVES) });
    const many = makeVariant("many", {
      reviews: makeReviews(8, { ...ALL_FIVES, reliability: 4, runningCosts: 4 }),
    });
    const dataset = [makeCar("few-car", [few]), makeCar("many-car", [many])];

    for (const style of STYLES) {
      const { results } = searchCars(dataset, { style }, NOW);
      expect(results.find((r) => r.variant.id === "many")?.rank).toBe(1);
      expect(results.find((r) => r.variant.id === "few")?.rank).toBe(2);
    }
  });
});

describe("formule komponenti", () => {
  it("pouzdanost kažnjava ozbiljnost i cenu popravke, uz gornju granicu za cenu", () => {
    expect(reliabilityScore([])).toBe(100);
    expect(reliabilityScore([makeIssue({ severity: "low", estimatedRepairCostEur: 100 })])).toBe(90);
    expect(
      reliabilityScore([makeIssue({ severity: "high", estimatedRepairCostEur: 1000 })]),
    ).toBe(48);
    expect(reliabilityScore([makeIssue({ severity: "high", estimatedRepairCostEur: 5000 })])).toBe(48);
  });

  it("troškovi vožnje koriste potrošnju i faktor goriva", () => {
    expect(runningCostsScore({ fuel: "petrol", consumptionL100km: 3 })).toBe(100);
    expect(runningCostsScore({ fuel: "petrol", consumptionL100km: 8 })).toBe(0);
    const lpg = runningCostsScore({ fuel: "lpg", consumptionL100km: 8.8 });
    const petrol = runningCostsScore({ fuel: "petrol", consumptionL100km: 8.8 });
    expect(lpg).toBeGreaterThan(petrol);
    expect(runningCostsScore({ fuel: "diesel", consumptionL100km: 3.8 })).toBeGreaterThan(
      runningCostsScore({ fuel: "petrol", consumptionL100km: 6.8 }),
    );
  });

  it("bezbednost i oprema kombinuju zvezdice i broj stavki opreme", () => {
    expect(safetyEquipmentScore({ safetyRating: 5, equipment: FULL_EQUIPMENT })).toBe(100);
    expect(safetyEquipmentScore({ safetyRating: 3, equipment: "Klima; Tempomat; Radio" })).toBeCloseTo(
      56,
      6,
    );
    expect(safetyEquipmentScore({ safetyRating: 0, equipment: "" })).toBe(0);
  });

  it("performanse kombinuju odnos snaga/masa i 0-100 km/h", () => {
    expect(performanceScore({ hp: 160, weightKg: 1000, zeroTo100Sec: 5.5 })).toBe(100);
    expect(performanceScore({ hp: 55, weightKg: 1000, zeroTo100Sec: 14 })).toBe(0);
    const hotHatch = performanceScore({ hp: 230, weightKg: 1420, zeroTo100Sec: 6.4 });
    const cityCar = performanceScore({ hp: 75, weightKg: 1075, zeroTo100Sec: 13.4 });
    expect(hotHatch).toBeGreaterThan(cityCar);
    expect(hotHatch).toBeGreaterThan(80);
  });
});

describe("rangiranje, razlozi i tipični kvarovi", () => {
  const ecoVariant = makeVariant("eco", {
    hp: 90,
    weightKg: 1120,
    zeroTo100Sec: 12.5,
    consumptionL100km: 3.8,
    safetyRating: 4,
    equipment: "Klima; Tempomat; Radio; Parking senzori; Multimedija",
    prices: [makePrice("eco", 2018, 8000)],
    reviews: makeReviews(8, { reliability: 5, runningCosts: 5, comfort: 4, performance: 3, partsAvailability: 4 }),
    issues: [makeIssue({ severity: "low", estimatedRepairCostEur: 100, title: "Manji kvar" })],
  });
  const fastVariant = makeVariant("fast", {
    fuel: "petrol",
    hp: 230,
    weightKg: 1420,
    zeroTo100Sec: 6.4,
    consumptionL100km: 6.8,
    safetyRating: 5,
    equipment: FULL_EQUIPMENT,
    prices: [makePrice("fast", 2017, 18500)],
    reviews: makeReviews(8, ALL_FIVES),
    issues: [
      makeIssue({ severity: "medium", estimatedRepairCostEur: 250, title: "Skup kvar" }),
      makeIssue({ severity: "low", estimatedRepairCostEur: 120, title: "Manji kvar" }),
    ],
  });
  const dataset = [makeCar("eco-car", [ecoVariant]), makeCar("fast-car", [fastVariant])];

  it("best buy favorizuje ekonomičan i pouzdan auto, sportski favorizuje performanse", () => {
    const bestBuy = searchCars(dataset, { style: "best_buy" }, NOW).results;
    expect(bestBuy.map((r) => r.variant.id)).toEqual(["eco", "fast"]);
    expect(bestBuy[0]?.rank).toBe(1);
    expect(bestBuy[1]?.rank).toBe(2);

    const sporty = searchCars(dataset, { style: "sporty" }, NOW).results;
    expect(sporty.map((r) => r.variant.id)).toEqual(["fast", "eco"]);
  });

  it("ukupna ocena je ponderisani zbir komponenti iz configa (best buy i sporty)", () => {
    // Each car is scored as the only candidate so value for money is exactly 100.
    const ecoOnly = makeCar("eco-only", [ecoVariant]);
    const fastOnly = makeCar("fast-only", [fastVariant]);
    const [eco] = rankCandidates(
      buildCandidates([ecoOnly], { style: "best_buy" }),
      "best_buy",
      NOW,
    );
    const [fast] = rankCandidates(
      buildCandidates([fastOnly], { style: "sporty" }),
      "sporty",
      NOW,
    );
    expect(eco).toBeDefined();
    expect(fast).toBeDefined();
    if (!eco || !fast) return;

    const ecoOwner = summarizeOwnerRatings(ecoVariant.reviews);
    const expectedEco =
      reliabilityScore(ecoVariant.issues) * 0.3 +
      runningCostsScore(ecoVariant) * 0.25 +
      100 * 0.2 +
      ecoOwner.weightedScore * 0.15 +
      safetyEquipmentScore(ecoVariant) * 0.1;
    expect(eco.overallScore).toBeCloseTo(Math.round(expectedEco * 100) / 100, 2);
    expect(eco.componentScores.value).toBe(100);

    const fastOwner = summarizeOwnerRatings(fastVariant.reviews);
    const expectedFast =
      performanceScore(fastVariant) * 0.35 +
      reliabilityScore(fastVariant.issues) * 0.25 +
      fastOwner.weightedScore * 0.15 +
      runningCostsScore(fastVariant) * 0.15 +
      100 * 0.1;
    expect(fast.overallScore).toBeCloseTo(Math.round(expectedFast * 100) / 100, 2);
  });

  it("vrednost za novac koristi globalni benchmark iz cele baze i ista je pod različitim filterima", () => {
    const benchmark = buildValueBenchmark(dataset);
    expect(benchmark).toBeGreaterThan(0);
    const [eco, fast] = searchCars(dataset, { style: "best_buy" }, NOW).results;
    // dataset has only these two cars, so the better ratio gets 100 and the other is scaled.
    expect(Math.max(eco!.componentScores.value, fast!.componentScores.value)).toBe(100);
    expect(Math.min(eco!.componentScores.value, fast!.componentScores.value)).toBeLessThan(100);

    // Filter down to a single car: value must stay the same as in the full result set.
    const onlyFast = makeVariant("fast", {
      fuel: "petrol",
      hp: 230,
      weightKg: 1420,
      zeroTo100Sec: 6.4,
      consumptionL100km: 6.8,
      safetyRating: 5,
      equipment: FULL_EQUIPMENT,
      prices: [makePrice("fast", 2017, 18500)],
      reviews: makeReviews(8, ALL_FIVES),
      issues: [
        makeIssue({ severity: "medium", estimatedRepairCostEur: 250, title: "Skup kvar" }),
        makeIssue({ severity: "low", estimatedRepairCostEur: 120, title: "Manji kvar" }),
      ],
    });
    const filteredDataset = dataset; // same full dataset used as benchmark pool
    const only = searchCars(filteredDataset, { style: "best_buy", fuel: "petrol" }, NOW).results;
    expect(only).toHaveLength(1);
    expect(only[0]!.variant.id).toBe("fast");
    expect(only[0]!.componentScores.value).toBe(fast!.componentScores.value);
    expect(only[0]!.componentScores.value).toBeLessThan(100);

    const selected = scoreSelection(
      filteredDataset,
      [{ variantId: "fast", modelYear: 2017 }],
      "best_buy",
      NOW,
    )[0]!;
    expect(selected.componentScores.value).toBe(fast!.componentScores.value);
    expect(onlyFast.id).toBe("fast");
  });

  it("vrednost za novac je 100 za najbolji odnos koristi i cene u izboru", () => {
    const results = rankCandidates(
      buildCandidates(dataset, { style: "best_buy" }),
      "best_buy",
      NOW,
    );
    const values = results.map((r) => r.componentScores.value);
    expect(Math.max(...values)).toBe(100);
    expect(Math.min(...values)).toBeLessThan(100);
  });

  it("svaki rezultat ima prednosti, mane i tipične kvarove sortirane po ozbiljnosti", () => {
    for (const style of STYLES) {
      const { results } = searchCars(dataset, { style }, NOW);
      expect(results.length).toBe(2);
      for (const result of results) {
        expect(result.pros.length).toBe(2);
        expect(result.cons.length).toBe(2);
        expect([...result.pros, ...result.cons].every((text) => text.length > 20)).toBe(true);
        expect(result.typicalIssues.length).toBeLessThanOrEqual(3);
      }
    }

    const [fast] = searchCars(dataset, { style: "sporty" }, NOW).results;
    expect(fast?.typicalIssues.map((issue) => issue.title)).toEqual(["Skup kvar", "Manji kvar"]);
    expect(fast?.typicalIssues[0]?.severity).toBe("medium");
  });

  it("sortIssues sortira po ozbiljnosti, zatim po ceni popravke", () => {
    const sorted = sortIssues([
      makeIssue({ title: "Nizak skup", severity: "low", estimatedRepairCostEur: 500 }),
      makeIssue({ title: "Visok jeftin", severity: "high", estimatedRepairCostEur: 100 }),
      makeIssue({ title: "Srednji", severity: "medium", estimatedRepairCostEur: 300 }),
      makeIssue({ title: "Visok skup", severity: "high", estimatedRepairCostEur: 800 }),
    ]);
    expect(sorted.map((issue) => issue.title)).toEqual([
      "Visok skup",
      "Visok jeftin",
      "Srednji",
      "Nizak skup",
    ]);
  });

  it("auto sa malo osvrta dobija 'Malo podataka' u razlozima i neutralnu ocenu vlasnika", () => {
    const lowDataVariant = makeVariant("low-data", {
      prices: [makePrice("low-data", 2018, 9000)],
      reviews: makeReviews(2, ALL_FIVES),
    });
    const car = makeCar("low-data-car", [lowDataVariant]);
    const [result] = rankCandidates(
      buildCandidates([car], { style: "best_buy" }),
      "best_buy",
      NOW,
    );
    expect(result?.cons.some((text) => text.includes("Malo podataka"))).toBe(true);
    expect(result?.ownerRating.hasEnoughData).toBe(false);
    expect(result?.componentScores.ownerRating).toBeLessThan(100);
  });

  it("automobil bez ijednog osvrta takođe nosi 'Malo podataka'", () => {
    const noReviews = makeVariant("no-reviews", { prices: [makePrice("no-reviews", 2018, 9000)] });
    const [result] = rankCandidates(
      buildCandidates([makeCar("no-reviews-car", [noReviews])], { style: "family" }),
      "family",
      NOW,
    );
    expect(result?.cons.some((text) => text.includes("Malo podataka"))).toBe(true);
    expect(result?.ownerRating.count).toBe(0);
  });

  it("rezultati su deterministički sortirani i rangirani 1..N", () => {
    const { results, style, candidateCount } = searchCars(
      dataset,
      { style: "family" as Style },
      NOW,
    );
    expect(style).toBe("family");
    expect(candidateCount).toBe(2);
    expect(results.map((r) => r.rank)).toEqual([1, 2]);
    expect(results[0]!.overallScore).toBeGreaterThanOrEqual(results[1]!.overallScore);
  });

  it("scoreSelection rangira samo izabrane varijante i godišta", () => {
    const results = scoreSelection(
      dataset,
      [
        { variantId: "eco", modelYear: 2018 },
        { variantId: "fast", modelYear: 2017 },
        { variantId: "nepostoji", modelYear: 2018 },
        { variantId: "eco", modelYear: 2018 },
      ],
      "sporty",
      NOW,
    );
    expect(results).toHaveLength(2);
    expect(results.map((r) => r.variant.id)).toEqual(["fast", "eco"]);
    expect(results.every((r) => r.rank >= 1)).toBe(true);
  });
});
