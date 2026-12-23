import { cache } from "react";
import type { Body, Fuel, Gearbox, Severity } from "./domain";
import { priceSource, type PriceSnapshot } from "./price-source";
import { prisma } from "./prisma";
import type { CarSnapshot, IssueSnapshot, ReviewSnapshot, VariantSnapshot } from "./ranking";

/**
 * Loads the whole catalog (all DEMO models in the current database) with prices
 * served through the PriceSource interface and ONLY approved reviews attached.
 * React cache() deduplicates the query between generateMetadata and the page
 * within the same request.
 */
export const getCatalog = cache(async (): Promise<CarSnapshot[]> => {
  const [carRows, prices] = await Promise.all([
    prisma.carModel.findMany({
      include: {
        variants: {
          include: {
            reviews: {
              where: { approved: true, deletedAt: null },
              orderBy: [{ createdAt: "desc" }, { id: "desc" }],
              include: { _count: { select: { helpfulVotes: true } } },
            },
          },
        },
        knownIssues: {
          orderBy: [{ estimatedRepairCostEur: "desc" }, { title: "asc" }],
        },
      },
    }),
    priceSource.loadPrices(),
  ]);

  const pricesByVariant = new Map<string, PriceSnapshot[]>();
  for (const price of prices) {
    const list = pricesByVariant.get(price.variantId) ?? [];
    list.push(price);
    pricesByVariant.set(price.variantId, list);
  }

  const catalog: CarSnapshot[] = carRows.map((car) => {
    const variants: VariantSnapshot[] = car.variants.map((variant) => {
      const issues: IssueSnapshot[] = car.knownIssues
        .filter((issue) => issue.variantId === null || issue.variantId === variant.id)
        .map((issue) => ({
          id: issue.id,
          variantId: issue.variantId,
          title: issue.title,
          description: issue.description,
          severity: issue.severity as Severity,
          estimatedRepairCostEur: issue.estimatedRepairCostEur,
          sourceUrl: issue.sourceUrl,
          isDemo: issue.isDemo,
          mileageRange: issue.mileageRange,
          sourceCheckedAt: issue.sourceCheckedAt,
        }));

      const reviews: ReviewSnapshot[] = variant.reviews.map((review) => ({
        id: review.id,
        author: review.author,
        reliability: review.reliability,
        runningCosts: review.runningCosts,
        comfort: review.comfort,
        performance: review.performance,
        partsAvailability: review.partsAvailability,
        text: review.text,
        mileage: review.mileage,
        monthsOwned: review.monthsOwned,
        isDemo: review.isDemo,
        createdAt: review.createdAt,
        verifiedOwner: review.verifiedOwner,
        repairDescription: review.repairDescription,
        repairCostEur: review.repairCostEur,
        photoPath: review.photoPath,
        helpfulCount: review._count.helpfulVotes,
      }));

      return {
        id: variant.id,
        engine: variant.engine,
        fuel: variant.fuel as Fuel,
        hp: variant.hp,
        gearbox: variant.gearbox as Gearbox,
        body: variant.body as Body,
        weightKg: variant.weightKg,
        zeroTo100Sec: variant.zeroTo100Sec,
        consumptionL100km: variant.consumptionL100km,
        safetyRating: variant.safetyRating,
        equipment: variant.equipment,
        isDemo: variant.isDemo,
        sourceUrl: variant.sourceUrl,
        sourceCheckedAt: variant.sourceCheckedAt,
        prices: pricesByVariant.get(variant.id) ?? [],
        reviews,
        issues,
      };
    });

    return {
      id: car.id,
      make: car.make,
      model: car.model,
      generation: car.generation,
      productionFrom: car.productionFrom,
      productionTo: car.productionTo,
      isDemo: car.isDemo,
      sourceUrl: car.sourceUrl,
      sourceCheckedAt: car.sourceCheckedAt,
      variants,
    };
  });

  catalog.sort(
    (a, b) =>
      a.make.localeCompare(b.make, "sr-Latn") ||
      a.model.localeCompare(b.model, "sr-Latn") ||
      a.generation.localeCompare(b.generation, "sr-Latn"),
  );

  return catalog;
});
