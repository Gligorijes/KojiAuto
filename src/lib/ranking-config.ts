import type { Fuel, Severity, Style } from "./domain";

/**
 * Single source of truth for ranking.
 *
 * Every style lists all seven score components. Zero means the component does
 * not affect that style. Weights for each style must add up to 100.
 */

export const SCORE_COMPONENTS = [
  "reliability",
  "runningCosts",
  "value",
  "ownerRating",
  "safetyEquipment",
  "performance",
  "comfort",
] as const;

export type ScoreComponent = (typeof SCORE_COMPONENTS)[number];

export const STYLE_WEIGHTS: Record<Style, Record<ScoreComponent, number>> = {
  // Given in the brief: reliability 30, running costs 25, value 20, owner rating 15, safety & equipment 10.
  best_buy: {
    reliability: 30,
    runningCosts: 25,
    value: 20,
    ownerRating: 15,
    safetyEquipment: 10,
    performance: 0,
    comfort: 0,
  },
  // Given in the brief: performance 35, reliability 25, owner rating 15, running costs 15, value 10.
  sporty: {
    reliability: 25,
    runningCosts: 15,
    value: 10,
    ownerRating: 15,
    safetyEquipment: 0,
    performance: 35,
    comfort: 0,
  },
  // Proposed: family buyers pay for safety, space/comfort and predictable costs.
  family: {
    reliability: 20,
    runningCosts: 15,
    value: 10,
    ownerRating: 10,
    safetyEquipment: 25,
    performance: 0,
    comfort: 20,
  },
  // Proposed: city driving rewards low running costs, comfort and value; reliability and safety stay relevant.
  city: {
    reliability: 20,
    runningCosts: 20,
    value: 15,
    ownerRating: 15,
    safetyEquipment: 15,
    performance: 0,
    comfort: 15,
  },
  // Proposed: the most cost-focused profile. Reliability and value prevent a cheap but fragile car from winning.
  economical: {
    reliability: 25,
    runningCosts: 35,
    value: 20,
    ownerRating: 10,
    safetyEquipment: 10,
    performance: 0,
    comfort: 0,
  },
};

/**
 * Parameters behind the 0-100 component scores.
 * These are transparent heuristics, not claims about real-world measurements.
 */
export const RANKING_PARAMS = {
  ownerRating: {
    /** Bayesian prior on the 1-5 rating scale used when a car has few or no reviews. */
    prior: 3.5,
    /** Number of approved reviews at which the real average and the prior have equal weight. */
    confidenceCount: 5,
  },
  reliability: {
    /** Penalty points for one known issue of each severity. */
    severityPenalty: { low: 8, medium: 18, high: 32 } satisfies Record<Severity, number>,
    /** Additional penalty: 1 point per this many EUR of estimated repair cost... */
    repairCostDivisorEur: 50,
    /** ...capped so one very expensive issue does not dominate the whole score. */
    maxRepairCostPenalty: 20,
  },
  runningCosts: {
    /**
     * Relative energy cost factor multiplied by consumption.
     * This is a simple heuristic (not live fuel prices) so LPG/hybrid/electric
     * cars are not compared only by litres. For electric cars consumption is kWh/100 km.
     */
    fuelCostFactor: {
      petrol: 1,
      diesel: 0.9,
      hybrid: 0.85,
      lpg: 0.7,
      electric: 0.25,
    } satisfies Record<Fuel, number>,
    /** Cost proxy at or below this value scores 100. */
    bestProxy: 3.0,
    /** Cost proxy at or above this value scores 0. */
    worstProxy: 8.0,
  },
  safetyEquipment: {
    safetyShare: 0.6,
    equipmentShare: 0.4,
    /** This many equipment items (semicolon-separated) saturate the equipment score. */
    equipmentTargetCount: 6,
  },
  performance: {
    /** Power-to-weight range in hp per tonne: 55 -> 0 points, 160 -> 100 points. */
    powerToWeightMin: 55,
    powerToWeightMax: 160,
    /** 0-100 km/h range: 14 s -> 0 points, 5.5 s -> 100 points. */
    zeroTo100WorstSec: 14,
    zeroTo100BestSec: 5.5,
    powerToWeightShare: 0.55,
    zeroTo100Share: 0.45,
  },
  value: {
    /**
     * "What you get" score used for benefit-per-euro:
     * model year 20, safety & equipment 25, performance 20, running costs 20, reliability 15.
     */
    benefitWeights: {
      modelYear: 20,
      safetyEquipment: 25,
      performance: 20,
      runningCosts: 20,
      reliability: 15,
    },
    /** Model years are normalised on an absolute scale for the benefit score. */
    modelYearMin: 2010,
    modelYearMax: 2022,
  },
} as const;
