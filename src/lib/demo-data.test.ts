import { describe, expect, it } from "vitest";
import { prepareDemoData } from "../../prisma/demo-data";
import { OUTDATED_PRICE_AFTER_DAYS } from "./domain";

const NOW = new Date("2026-12-17T12:00:00.000Z");
const DAY_MS = 86_400_000;
const prepared = prepareDemoData({ now: NOW });

const variants = prepared.flatMap((car) =>
  car.variants.map((variant) => ({ car, variant })),
);
const prices = variants.flatMap(({ variant }) => variant.prices);
const reviews = variants.flatMap(({ variant }) => variant.reviews);
const issues = prepared.flatMap((car) => car.issues);

describe("DEMO podaci", () => {
  it("sadrži 25 modela, 49 varijanti, 147 cena, 75 problema i 241 osvrt", () => {
    expect(prepared).toHaveLength(25);
    expect(variants).toHaveLength(49);
    expect(prices).toHaveLength(147);
    expect(issues).toHaveLength(75);
    expect(reviews).toHaveLength(241);
    expect(reviews.filter((review) => review.approved)).toHaveLength(238);
    expect(reviews.filter((review) => !review.approved)).toHaveLength(3);
  });

  it("uključuje 15 DEMO modela iz perioda 2000–2010 sa specifikacijama, cenama, kvarovima i osvrtima", () => {
    const classic = prepared.filter(
      (car) => car.data.productionFrom >= 2000 && car.data.productionTo <= 2010,
    );
    expect(classic).toHaveLength(15);
    expect(classic.map((car) => `${car.data.make} ${car.data.model}`)).toEqual(
      expect.arrayContaining([
        "Volkswagen Golf",
        "Volkswagen Passat",
        "Volkswagen Polo",
        "Škoda Octavia",
        "Renault Megane",
        "Renault Clio",
        "Peugeot 307",
        "Citroen Xsara Picasso",
        "Ford Mondeo",
        "Opel Corsa",
        "Opel Vectra",
        "Toyota Corolla",
        "Toyota Prius",
        "Honda Civic",
        "Honda CR-V",
      ]),
    );

    for (const car of classic) {
      expect(car.data.isDemo).toBe(true);
      expect(car.variants.length).toBeGreaterThanOrEqual(1);
      expect(car.issues.length).toBeGreaterThanOrEqual(3);
      for (const variant of car.variants) {
        expect(variant.prices.length).toBeGreaterThanOrEqual(3);
        expect(variant.prices.every((price) => price.modelYear >= 2001 && price.modelYear <= 2010)).toBe(true);
        expect(variant.reviews.length).toBeGreaterThan(0);
        expect(variant.data.equipment.split(";").length).toBeGreaterThanOrEqual(4);
        expect(variant.data.isDemo).toBe(true);
      }
    }
  });

  it("ima jedinstvene ključeve modela i varijanti", () => {
    const carKeys = prepared.map((car) => car.key);
    expect(new Set(carKeys).size).toBe(carKeys.length);

    const variantKeys = variants.map(({ car, variant }) => `${car.key}/${variant.key}`);
    expect(new Set(variantKeys).size).toBe(variantKeys.length);
  });

  it("svaki zapis je jasno označen kao DEMO i koristi primer.invalid izvor", () => {
    for (const car of prepared) {
      expect(car.data.isDemo).toBe(true);
      expect(car.data.sourceUrl).toMatch(/^https:\/\/example\.invalid\/demo\/koji-auto\//);

      for (const variant of car.variants) {
        expect(variant.data.isDemo).toBe(true);
        expect(variant.data.sourceUrl).toMatch(/^https:\/\/example\.invalid\/demo\/koji-auto\//);
      }

      for (const issue of car.issues) {
        expect(issue.data.isDemo).toBe(true);
        expect(issue.data.sourceUrl).toMatch(/^https:\/\/example\.invalid\/demo\/koji-auto\//);
      }
    }

    for (const price of prices) {
      expect(price.isDemo).toBe(true);
      expect(price.source).toMatch(/^DEMO/);
      expect(price.sourceUrl).toMatch(/^https:\/\/example\.invalid\/demo\/koji-auto\//);
    }

    for (const review of reviews) {
      expect(review.isDemo).toBe(true);
      expect(review.author).toMatch(/^DEMO — /);
    }
  });

  it("cene su ispravne, unutar godina proizvodnje i vezane za varijantu", () => {
    for (const car of prepared) {
      const { productionFrom, productionTo } = car.data;
      for (const variant of car.variants) {
        expect(variant.prices.length).toBeGreaterThan(0);
        const years = new Set<number>();

        for (const price of variant.prices) {
          expect(price.modelYear).toBeGreaterThanOrEqual(productionFrom);
          expect(price.modelYear).toBeLessThanOrEqual(productionTo);
          expect(years.has(price.modelYear)).toBe(false);
          years.add(price.modelYear);

          expect(price.minEur).toBeLessThan(price.medianEur);
          expect(price.medianEur).toBeLessThan(price.maxEur);
          expect(price.adsCount).toBeGreaterThan(0);
        }
      }
    }
  });

  it("sadrži sveže i zastarele cene, da se može testirati oznaka zastarelosti", () => {
    const agesInDays = prices.map((price) => (NOW.getTime() - price.date.getTime()) / DAY_MS);
    expect(agesInDays.some((age) => age < OUTDATED_PRICE_AFTER_DAYS)).toBe(true);
    expect(agesInDays.some((age) => age > OUTDATED_PRICE_AFTER_DAYS)).toBe(true);
  });

  it("osvrti imaju ocene 1-5 i dovoljno različitih uzoraka za ponderisani prosek", () => {
    for (const review of reviews) {
      for (const rating of [
        review.reliability,
        review.runningCosts,
        review.comfort,
        review.performance,
        review.partsAvailability,
      ]) {
        expect(Number.isInteger(rating)).toBe(true);
        expect(rating).toBeGreaterThanOrEqual(1);
        expect(rating).toBeLessThanOrEqual(5);
      }
      expect(review.text.length).toBeGreaterThanOrEqual(20);
      expect(review.mileage).toBeGreaterThan(0);
      expect(review.monthsOwned).toBeGreaterThan(0);
    }

    const approvedCounts = variants.map(
      ({ variant }) => variant.reviews.filter((review) => review.approved).length,
    );
    expect(approvedCounts.some((count) => count >= 5)).toBe(true);
    expect(approvedCounts.some((count) => count > 0 && count < 5)).toBe(true);
    expect(approvedCounts.some((count) => count === 0)).toBe(true);
  });

  it("poznati problemi su vezani za postojeće varijante ili za ceo model", () => {
    for (const car of prepared) {
      const keys = new Set(car.variants.map((variant) => variant.key));
      for (const issue of car.issues) {
        if (issue.variantKey !== undefined) {
          expect(keys.has(issue.variantKey)).toBe(true);
        }
        expect(issue.data.estimatedRepairCostEur).toBeGreaterThan(0);
      }
    }
  });
});
