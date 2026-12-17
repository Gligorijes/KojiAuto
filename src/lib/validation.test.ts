import { describe, expect, it } from "vitest";
import {
  adminUserCreateSchema,
  carModelInputSchema,
  knownIssueInputSchema,
  priceInputSchema,
  reviewExtraSchema,
  reviewInputSchema,
  reviewReportSchema,
  specCorrectionInputSchema,
  variantInputSchema,
} from "./validation";

describe("Zod validacija", () => {
  it("prihvata DEMO model bez izvora, ali odbija stvarni model bez izvora", () => {
    const base = {
      make: "Test",
      model: "Model",
      generation: "I",
      productionFrom: 2015,
      productionTo: 2020,
    };

    expect(carModelInputSchema.safeParse({ ...base, isDemo: true }).success).toBe(true);

    const realWithoutSource = carModelInputSchema.safeParse({ ...base, isDemo: false });
    expect(realWithoutSource.success).toBe(false);
    if (!realWithoutSource.success) {
      expect(realWithoutSource.error.issues[0]?.path).toEqual(["sourceUrl"]);
    }

    expect(
      carModelInputSchema.safeParse({
        ...base,
        isDemo: false,
        sourceUrl: "https://www.example.com/izvor",
      }).success,
    ).toBe(true);
  });

  it("odbija pogrešan opseg proizvodnje", () => {
    const result = carModelInputSchema.safeParse({
      make: "Test",
      model: "Model",
      generation: "I",
      productionFrom: 2020,
      productionTo: 2015,
      isDemo: true,
    });
    expect(result.success).toBe(false);
  });

  it("proverava odnos min/medijana/max cene i izvor za stvarne cene", () => {
    const base = {
      modelYear: 2018,
      minEur: 9000,
      medianEur: 10000,
      maxEur: 11000,
      adsCount: 5,
      source: "Ručni unos",
      date: new Date("2026-12-01"),
      isDemo: true,
    };

    expect(priceInputSchema.safeParse(base).success).toBe(true);
    expect(priceInputSchema.safeParse({ ...base, minEur: 10500 }).success).toBe(false);
    expect(priceInputSchema.safeParse({ ...base, maxEur: 9500 }).success).toBe(false);
    expect(priceInputSchema.safeParse({ ...base, isDemo: false }).success).toBe(false);
    expect(
      priceInputSchema.safeParse({
        ...base,
        isDemo: false,
        sourceUrl: "https://www.example.com/cene",
      }).success,
    ).toBe(true);
  });

  it("proverava ocene u osvrtu (1-5) i dužinu teksta", () => {
    const base = {
      author: "Petar P.",
      reliability: 4,
      runningCosts: 4,
      comfort: 3,
      performance: 4,
      partsAvailability: 5,
      text: "Ovo je originalni test osvrt koji ima dovoljno znakova.",
      mileage: 150000,
      monthsOwned: 24,
      isDemo: true,
    };

    expect(reviewInputSchema.safeParse(base).success).toBe(true);
    expect(reviewInputSchema.safeParse({ ...base, reliability: 6 }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ ...base, comfort: 0 }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ ...base, text: "Prekratko" }).success).toBe(false);
  });

  it("validira dodatna polja osvrta, prijave, ispravke i administratorskog naloga", () => {
    expect(reviewExtraSchema.safeParse({ email: "petar@example.com", repairCostEur: 250 }).success).toBe(true);
    expect(reviewExtraSchema.safeParse({ email: "nije-email" }).success).toBe(false);
    expect(reviewExtraSchema.safeParse({ repairCostEur: -1 }).success).toBe(false);

    expect(reviewReportSchema.safeParse({ reason: "spam" }).success).toBe(true);
    expect(reviewReportSchema.safeParse({ reason: "nepostojeci" }).success).toBe(false);

    const correction = {
      field: "hp",
      proposedValue: "120",
      sourceUrl: "https://example.com/izvor",
    };
    expect(specCorrectionInputSchema.safeParse(correction).success).toBe(true);
    expect(specCorrectionInputSchema.safeParse({ ...correction, field: "fuel" }).success).toBe(false);
    expect(specCorrectionInputSchema.safeParse({ ...correction, sourceUrl: "nije-url" }).success).toBe(false);

    const admin = {
      email: "ana@example.com",
      name: "Ana Petrović",
      role: "moderator",
      password: "jaka-lozinka-123",
    };
    expect(adminUserCreateSchema.safeParse(admin).success).toBe(true);
    expect(adminUserCreateSchema.safeParse({ ...admin, password: "kratka" }).success).toBe(false);
    expect(adminUserCreateSchema.safeParse({ ...admin, role: "superadmin" }).success).toBe(false);
  });

  it("zahteva URL izvora za poznati problem i ispravnu varijantu", () => {
    const issue = {
      title: "Test kvar",
      description: "Opis test kvara.",
      severity: "low",
      estimatedRepairCostEur: 100,
      sourceUrl: "https://www.example.com/kvar",
      isDemo: false,
    };
    expect(knownIssueInputSchema.safeParse(issue).success).toBe(true);
    expect(knownIssueInputSchema.safeParse({ ...issue, sourceUrl: "nije-url" }).success).toBe(false);

    const variant = {
      engine: "1.6",
      fuel: "diesel",
      hp: 115,
      gearbox: "manual",
      body: "hatchback",
      weightKg: 1300,
      zeroTo100Sec: 10.5,
      consumptionL100km: 4.1,
      safetyRating: 5,
      equipment: "Klima uređaj",
      isDemo: true,
    };
    expect(variantInputSchema.safeParse(variant).success).toBe(true);
    expect(variantInputSchema.safeParse({ ...variant, fuel: "benzin" }).success).toBe(false);
    expect(variantInputSchema.safeParse({ ...variant, safetyRating: 6 }).success).toBe(false);
  });
});
