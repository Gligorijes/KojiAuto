import {
  DAY_MS,
  MIN_REVIEWS_FOR_RATING,
  OUTDATED_PRICE_AFTER_DAYS,
  RATING_KEYS,
  type Body,
  type Fuel,
  type Gearbox,
  type RatingKey,
  type Severity,
  type Style,
} from "./domain";
import {
  EQUIPMENT_FORMS,
  ISSUE_FORMS,
  REVIEW_FORMS,
  formatConsumption,
  formatDecimal,
  formatEur,
  plural,
  splitEquipment,
} from "./format";
import { fuelLabel, scoreComponentLabel } from "./labels";
import type { PriceSnapshot } from "./price-source";
import { matchesTextQuery } from "./quick-search";
import { RANKING_PARAMS, SCORE_COMPONENTS, STYLE_WEIGHTS, type ScoreComponent } from "./ranking-config";

/* -------------------------------------------------------------------------- */
/* Snapshot types (plain objects, so ranking logic is pure and easy to test)  */
/* -------------------------------------------------------------------------- */

export type ReviewSnapshot = {
  id: string;
  author: string;
  reliability: number;
  runningCosts: number;
  comfort: number;
  performance: number;
  partsAvailability: number;
  text: string;
  mileage: number;
  monthsOwned: number;
  isDemo: boolean;
  createdAt: Date;
  verifiedOwner?: boolean;
  repairDescription?: string | null;
  repairCostEur?: number | null;
  photoPath?: string | null;
  helpfulCount?: number;
};

export type IssueSnapshot = {
  id: string;
  variantId: string | null;
  title: string;
  description: string;
  severity: Severity;
  estimatedRepairCostEur: number;
  sourceUrl: string;
  isDemo: boolean;
  mileageRange?: string | null;
  sourceCheckedAt?: Date | null;
};

export type VariantSnapshot = {
  id: string;
  engine: string;
  fuel: Fuel;
  hp: number;
  gearbox: Gearbox;
  body: Body;
  weightKg: number;
  zeroTo100Sec: number;
  consumptionL100km: number;
  safetyRating: number;
  equipment: string;
  isDemo: boolean;
  sourceUrl: string | null;
  sourceCheckedAt?: Date | null;
  prices: PriceSnapshot[];
  /** Approved reviews only. Pending reviews must never be passed in here. */
  reviews: ReviewSnapshot[];
  /** Known issues that apply to this variant (model-wide + variant-specific). */
  issues: IssueSnapshot[];
};

export type CarSnapshot = {
  id: string;
  make: string;
  model: string;
  generation: string;
  productionFrom: number;
  productionTo: number;
  isDemo: boolean;
  sourceUrl: string | null;
  sourceCheckedAt?: Date | null;
  variants: VariantSnapshot[];
};

/* -------------------------------------------------------------------------- */
/* Filters and candidates                                                     */
/* -------------------------------------------------------------------------- */

export type SearchFilters = {
  maxBudget?: number;
  maxHp?: number;
  fuel?: Fuel;
  gearbox?: Gearbox;
  body?: Body;
  minYear?: number;
  maxYear?: number;
  style: Style;
  /** Leftover free-text terms from the quick search, matched against make/model/generation/engine. */
  text?: string;
};

export type Candidate = {
  car: CarSnapshot;
  variant: VariantSnapshot;
  price: PriceSnapshot;
};

export type SelectionItem = {
  variantId: string;
  modelYear: number;
};

/* -------------------------------------------------------------------------- */
/* Price helpers                                                              */
/* -------------------------------------------------------------------------- */

function comparePriceFreshnessDesc(a: PriceSnapshot, b: PriceSnapshot): number {
  return (
    b.date.getTime() - a.date.getTime() ||
    b.createdAt.getTime() - a.createdAt.getTime() ||
    b.id.localeCompare(a.id)
  );
}

/** Latest snapshot for each model year of one variant. */
export function latestPriceByYear(prices: readonly PriceSnapshot[]): Map<number, PriceSnapshot> {
  const latest = new Map<number, PriceSnapshot>();
  const sorted = [...prices].sort(comparePriceFreshnessDesc);
  for (const price of sorted) {
    if (!latest.has(price.modelYear)) latest.set(price.modelYear, price);
  }
  return latest;
}

/** Strictly older than 30 days by default. */
export function isPriceOutdated(
  date: Date,
  now: Date = new Date(),
  thresholdDays: number = OUTDATED_PRICE_AFTER_DAYS,
): boolean {
  return now.getTime() - date.getTime() > thresholdDays * DAY_MS;
}

export function priceAgeInDays(date: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / DAY_MS));
}

/**
 * Hard filters first, then budget/year selection:
 * - variant filters: max hp, fuel, gearbox, body;
 * - for each remaining variant, look at its latest price snapshot per model year;
 * - keep model years >= minYear whose MEDIAN price is <= maxBudget;
 * - choose the newest such model year (one candidate per variant).
 */
export function buildCandidates(dataset: readonly CarSnapshot[], filters: SearchFilters): Candidate[] {
  const candidates: Candidate[] = [];

  for (const car of dataset) {
    for (const variant of car.variants) {
      if (filters.maxHp !== undefined && variant.hp > filters.maxHp) continue;
      if (filters.fuel !== undefined && variant.fuel !== filters.fuel) continue;
      if (filters.gearbox !== undefined && variant.gearbox !== filters.gearbox) continue;
      if (filters.body !== undefined && variant.body !== filters.body) continue;
      if (filters.text && !matchesTextQuery(car, variant, filters.text)) continue;

      const eligiblePrices = [...latestPriceByYear(variant.prices).values()].filter(
        (price) =>
          (filters.minYear === undefined || price.modelYear >= filters.minYear) &&
          (filters.maxYear === undefined || price.modelYear <= filters.maxYear) &&
          (filters.maxBudget === undefined || price.medianEur <= filters.maxBudget),
      );

      if (eligiblePrices.length === 0) continue;
      eligiblePrices.sort((a, b) => b.modelYear - a.modelYear);
      const chosen = eligiblePrices[0];
      if (!chosen) continue;

      candidates.push({ car, variant, price: chosen });
    }
  }

  return candidates;
}

/** All model years that have at least one price snapshot, newest first. */
export function collectAvailableYears(dataset: readonly CarSnapshot[]): number[] {
  const years = new Set<number>();
  for (const car of dataset) {
    for (const variant of car.variants) {
      for (const price of variant.prices) years.add(price.modelYear);
    }
  }
  return [...years].sort((a, b) => b - a);
}

/* -------------------------------------------------------------------------- */
/* Component scores                                                           */
/* -------------------------------------------------------------------------- */

function clampScore(value: number): number {
  return Math.min(100, Math.max(0, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function ratingToScore(rating1to5: number): number {
  return clampScore(((rating1to5 - 1) / 4) * 100);
}

export function bayesianEstimate(
  reviewCount: number,
  averageRating: number | null,
  prior: number = RANKING_PARAMS.ownerRating.prior,
  confidenceCount: number = RANKING_PARAMS.ownerRating.confidenceCount,
): number {
  const safeAverage = reviewCount > 0 && averageRating !== null ? averageRating : prior;
  return (safeAverage * reviewCount + prior * confidenceCount) / (reviewCount + confidenceCount);
}

export type OwnerRatingSummary = {
  count: number;
  hasEnoughData: boolean;
  /** Raw averages of the approved reviews, or null when there are no reviews. */
  averages: Record<RatingKey, number> | null;
  overallAverage: number | null;
  /** Weighted (Bayesian) average on the 1-5 scale used for ranking. */
  weightedOverall: number;
  /** weightedOverall converted to 0-100. */
  weightedScore: number;
};

export function summarizeOwnerRatings(reviews: readonly ReviewSnapshot[]): OwnerRatingSummary {
  const count = reviews.length;

  if (count === 0) {
    const weighted = bayesianEstimate(0, null);
    return {
      count: 0,
      hasEnoughData: false,
      averages: null,
      overallAverage: null,
      weightedOverall: round2(weighted),
      weightedScore: round2(ratingToScore(weighted)),
    };
  }

  const sums: Record<RatingKey, number> = {
    reliability: 0,
    runningCosts: 0,
    comfort: 0,
    performance: 0,
    partsAvailability: 0,
  };

  for (const review of reviews) {
    for (const key of RATING_KEYS) sums[key] += review[key];
  }

  const averages = {} as Record<RatingKey, number>;
  for (const key of RATING_KEYS) averages[key] = sums[key] / count;

  const overallAverage = RATING_KEYS.reduce((sum, key) => sum + averages[key], 0) / RATING_KEYS.length;
  const weightedOverall = bayesianEstimate(count, overallAverage);

  const roundedAverages = {} as Record<RatingKey, number>;
  for (const key of RATING_KEYS) roundedAverages[key] = round2(averages[key]);

  return {
    count,
    hasEnoughData: count >= MIN_REVIEWS_FOR_RATING,
    averages: roundedAverages,
    overallAverage: round2(overallAverage),
    weightedOverall: round2(weightedOverall),
    weightedScore: round2(ratingToScore(weightedOverall)),
  };
}

export function reliabilityScore(issues: readonly IssueSnapshot[]): number {
  const { severityPenalty, repairCostDivisorEur, maxRepairCostPenalty } = RANKING_PARAMS.reliability;
  const penalty = issues.reduce(
    (sum, issue) =>
      sum +
      severityPenalty[issue.severity] +
      Math.min(maxRepairCostPenalty, issue.estimatedRepairCostEur / repairCostDivisorEur),
    0,
  );
  return clampScore(100 - penalty);
}

export function runningCostsScore(variant: Pick<VariantSnapshot, "fuel" | "consumptionL100km">): number {
  const { fuelCostFactor, bestProxy, worstProxy } = RANKING_PARAMS.runningCosts;
  const proxy = variant.consumptionL100km * fuelCostFactor[variant.fuel];
  return clampScore(((worstProxy - proxy) / (worstProxy - bestProxy)) * 100);
}

export function safetyEquipmentScore(variant: Pick<VariantSnapshot, "safetyRating" | "equipment">): number {
  const { safetyShare, equipmentShare, equipmentTargetCount } = RANKING_PARAMS.safetyEquipment;
  const safety = clampScore((variant.safetyRating / 5) * 100);
  const equipmentCount = splitEquipment(variant.equipment).length;
  const equipment = clampScore((equipmentCount / equipmentTargetCount) * 100);
  return safety * safetyShare + equipment * equipmentShare;
}

export function performanceScore(
  variant: Pick<VariantSnapshot, "hp" | "weightKg" | "zeroTo100Sec">,
): number {
  const params = RANKING_PARAMS.performance;
  const powerToWeight = (variant.hp / variant.weightKg) * 1000;
  const powerScore = clampScore(
    ((powerToWeight - params.powerToWeightMin) / (params.powerToWeightMax - params.powerToWeightMin)) * 100,
  );
  const accelerationScore = clampScore(
    ((params.zeroTo100WorstSec - variant.zeroTo100Sec) /
      (params.zeroTo100WorstSec - params.zeroTo100BestSec)) *
      100,
  );
  return powerScore * params.powerToWeightShare + accelerationScore * params.zeroTo100Share;
}

function benefitScore(input: {
  modelYear: number;
  reliability: number;
  runningCosts: number;
  safetyEquipment: number;
  performance: number;
}): number {
  const weights = RANKING_PARAMS.value.benefitWeights;
  const yearScore = clampScore(
    ((input.modelYear - RANKING_PARAMS.value.modelYearMin) /
      (RANKING_PARAMS.value.modelYearMax - RANKING_PARAMS.value.modelYearMin)) *
      100,
  );
  return (
    (yearScore * weights.modelYear +
      input.safetyEquipment * weights.safetyEquipment +
      input.performance * weights.performance +
      input.runningCosts * weights.runningCosts +
      input.reliability * weights.reliability) /
    100
  );
}

type BaseMetrics = {
  candidate: Candidate;
  scores: Record<Exclude<ScoreComponent, "value">, number>;
  valueIndex: number;
  benefitScore: number;
  ownerRating: OwnerRatingSummary;
};

function computeBaseMetrics(candidate: Candidate): BaseMetrics {
  const { variant, price } = candidate;
  const ownerRating = summarizeOwnerRatings(variant.reviews);

  const reliability = clampScore(reliabilityScore(variant.issues));
  const runningCosts = clampScore(runningCostsScore(variant));
  const safetyEquipment = clampScore(safetyEquipmentScore(variant));
  const performance = clampScore(performanceScore(variant));
  const comfort = clampScore(
    ratingToScore(bayesianEstimate(ownerRating.count, ownerRating.averages?.comfort ?? null)),
  );

  const benefit = benefitScore({
    modelYear: price.modelYear,
    reliability,
    runningCosts,
    safetyEquipment,
    performance,
  });

  return {
    candidate,
    scores: {
      reliability,
      runningCosts,
      ownerRating: ownerRating.weightedScore,
      safetyEquipment,
      performance,
      comfort,
    },
    valueIndex: (benefit / Math.max(price.medianEur, 1)) * 1000,
    benefitScore: benefit,
    ownerRating,
  };
}

/* -------------------------------------------------------------------------- */
/* Reasons: pros, cons, typical issues                                        */
/* -------------------------------------------------------------------------- */

const SEVERITY_RANK: Record<Severity, number> = { low: 1, medium: 2, high: 3 };

export function sortIssues(issues: readonly IssueSnapshot[]): IssueSnapshot[] {
  return [...issues].sort(
    (a, b) =>
      SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] ||
      b.estimatedRepairCostEur - a.estimatedRepairCostEur ||
      a.title.localeCompare(b.title, "sr-Latn"),
  );
}

type ReasonPolarity = "pro" | "con";

function describeComponent(
  component: ScoreComponent,
  polarity: ReasonPolarity,
  candidate: Candidate,
  score: number,
  summary: OwnerRatingSummary,
): string {
  const { variant, price } = candidate;
  const scoreText = formatDecimal(score);

  // A top component in "cons" can still be objectively strong; be honest about it.
  if (polarity === "con" && score >= 75) {
    return `Na kriterijumu „${scoreComponentLabel(component)}“ nema većih zamerki (ocena ${scoreText}/100).`;
  }
  // A top component in "pros" can still be weak overall; do not pretend otherwise.
  if (polarity === "pro" && score < 55) {
    return `Relativno najbolje ocenjen kriterijum je „${scoreComponentLabel(component)}“ (ocena ${scoreText}/100), ali ni on nije jak.`;
  }

  const strong = score >= 75;
  const solid = score >= 55;

  switch (component) {
    case "reliability": {
      const issueCount = variant.issues.length;
      if (issueCount === 0) {
        return `U bazi nema evidentiranih poznatih kvarova za ovu varijantu (pouzdanost ${scoreText}/100).`;
      }
      const issueText = plural(issueCount, ISSUE_FORMS);
      const maxCost = Math.max(...variant.issues.map((issue) => issue.estimatedRepairCostEur));
      if (polarity === "pro") {
        return strong
          ? `Pouzdanost je jaka strana — ocena ${scoreText}/100; poznati kvarovi: ${issueText}, uglavnom niže ozbiljnosti ili jeftinijih za popravku.`
          : `Pouzdanost je solidna — ocena ${scoreText}/100; poznati kvarovi: ${issueText}, koje vredi proveriti pri kupovini.`;
      }
      return solid
        ? `Pouzdanost je dobra na papiru (${scoreText}/100), ali treba imati na umu poznate kvarove: ${issueText}, do oko ${formatEur(maxCost)} za popravku.`
        : `Pouzdanost je slabija strana — ocena ${scoreText}/100; poznati kvarovi: ${issueText}, sa popravkama do oko ${formatEur(maxCost)}.`;
    }

    case "runningCosts": {
      const consumptionText = formatConsumption(variant.consumptionL100km, variant.fuel);
      const fuelText = fuelLabel(variant.fuel).toLowerCase();
      if (polarity === "pro") {
        return strong
          ? `Troškovi vožnje su niski — potrošnja ${consumptionText} (${fuelText}), ocena ${scoreText}/100.`
          : `Troškovi vožnje su umereni — potrošnja ${consumptionText} (${fuelText}), ocena ${scoreText}/100.`;
      }
      return solid
        ? `Troškovi vožnje nisu najniži — potrošnja ${consumptionText} (${fuelText}) spušta ocenu na ${scoreText}/100.`
        : `Troškovi vožnje su iznad proseka — potrošnja ${consumptionText} (${fuelText}), ocena ${scoreText}/100.`;
    }

    case "safetyEquipment": {
      const equipmentText = plural(splitEquipment(variant.equipment).length, EQUIPMENT_FORMS);
      if (polarity === "pro") {
        return strong
          ? `Bezbednost ${variant.safetyRating}/5 i ${equipmentText} opreme daju jaku ocenu ${scoreText}/100.`
          : `Bezbednost ${variant.safetyRating}/5 uz ${equipmentText} opreme daje solidnu ocenu ${scoreText}/100.`;
      }
      return solid
        ? `Bezbednost ${variant.safetyRating}/5 i ${equipmentText} opreme ostavljaju prostor za bolje (ocena ${scoreText}/100).`
        : `Slabija bezbednost (${variant.safetyRating}/5) ili skromna oprema (${equipmentText}) spuštaju ocenu na ${scoreText}/100.`;
    }

    case "performance": {
      const powerToWeight = Math.round((variant.hp / variant.weightKg) * 1000);
      const accel = formatDecimal(variant.zeroTo100Sec);
      const facts = `${variant.hp} ks (${powerToWeight} ks/t) i ${accel} s do 100 km/h`;
      if (polarity === "pro") {
        return strong
          ? `Snažne performanse — ${facts}, ocena ${scoreText}/100.`
          : `Performanse su solidne — ${facts}, ocena ${scoreText}/100.`;
      }
      return solid
        ? `Performanse su skromnije — ${facts}, ocena ${scoreText}/100.`
        : `Performanse su slaba strana — ${facts}, ocena ${scoreText}/100.`;
    }

    case "value": {
      const priceText = formatEur(price.medianEur);
      if (polarity === "pro") {
        return strong
          ? `Vrednost za novac je među najboljim u ovom izboru — ocena ${scoreText}/100 za cenu od ${priceText}.`
          : `Vrednost za novac je korektna — ocena ${scoreText}/100 za cenu od ${priceText}.`;
      }
      return solid
        ? `Za cenu od ${priceText}, vrednost za novac je ispod najboljih u ovom izboru (ocena ${scoreText}/100).`
        : `Cena od ${priceText} je relativno visoka za ono što auto nudi u ovom izboru (vrednost ${scoreText}/100).`;
    }

    case "ownerRating": {
      if (summary.count === 0 || summary.overallAverage === null) {
        return `Još nema odobrenih osvrta vlasnika, pa je ocena vlasnika neutralna (${scoreText}/100).`;
      }
      const avgText = `${formatDecimal(summary.overallAverage)}/5`;
      const countText = plural(summary.count, REVIEW_FORMS);
      if (!summary.hasEnoughData) {
        return `Vlasnici su za sada zadovoljni (${avgText}), ali ima samo ${countText} — malo podataka.`;
      }
      if (polarity === "pro") {
        return strong
          ? `Vlasnici su zadovoljni — prosečna ocena ${avgText} iz ${countText}.`
          : `Ocena vlasnika je solidna — ${avgText} iz ${countText}.`;
      }
      return solid
        ? `Vlasnici su umereno zadovoljni — ${avgText} iz ${countText}; ima mesta za poboljšanje.`
        : `Vlasnici nisu preterano zadovoljni — ${avgText} iz ${countText}.`;
    }

    case "comfort": {
      if (summary.count === 0 || summary.averages === null) {
        return `Nema dovoljno osvrta o komforu, pa je ocena neutralna (${scoreText}/100).`;
      }
      const comfortText = `${formatDecimal(summary.averages.comfort)}/5`;
      const countText = plural(summary.count, REVIEW_FORMS);
      if (!summary.hasEnoughData) {
        return `Malo podataka o komforu: ${countText} daje ocenu ${comfortText} (ocena ${scoreText}/100).`;
      }
      if (polarity === "pro") {
        return strong
          ? `Vlasnici hvale komfor — ${comfortText} iz ${countText} (ocena ${scoreText}/100).`
          : `Komfor je solidno ocenjen — ${comfortText} iz ${countText} (ocena ${scoreText}/100).`;
      }
      return solid
        ? `Komfor je ispod proseka — ${comfortText} iz ${countText} (ocena ${scoreText}/100).`
        : `Vlasnici su najmanje zadovoljni komforom — ${comfortText} iz ${countText} (ocena ${scoreText}/100).`;
    }
  }
}

function lowDataReason(reviewCount: number): string {
  if (reviewCount === 0) {
    return "Malo podataka: još nema odobrenih osvrta vlasnika, pa je ocena vlasnika neutralna.";
  }
  return `Malo podataka: samo ${plural(reviewCount, REVIEW_FORMS)} — ocena vlasnika se još uvek prilagođava.`;
}

function buildPros(
  candidate: Candidate,
  style: Style,
  scores: Record<ScoreComponent, number>,
  summary: OwnerRatingSummary,
): string[] {
  const weights = STYLE_WEIGHTS[style];
  const active = SCORE_COMPONENTS.filter((component) => weights[component] > 0).sort(
    (a, b) =>
      weights[b] * scores[b] - weights[a] * scores[a] ||
      scores[b] - scores[a] ||
      SCORE_COMPONENTS.indexOf(a) - SCORE_COMPONENTS.indexOf(b),
  );

  const selected = active.filter((component) => scores[component] >= 55).slice(0, 2);
  for (const component of active) {
    if (selected.length >= 2) break;
    if (!selected.includes(component)) selected.push(component);
  }

  return selected.map((component) =>
    describeComponent(component, "pro", candidate, scores[component], summary),
  );
}

function buildCons(
  candidate: Candidate,
  style: Style,
  scores: Record<ScoreComponent, number>,
  summary: OwnerRatingSummary,
): string[] {
  const weights = STYLE_WEIGHTS[style];
  const lowData = !summary.hasEnoughData;

  // When reviews are scarce, their uncertainty is stated explicitly as one con.
  const candidates = SCORE_COMPONENTS.filter(
    (component) =>
      weights[component] > 0 && !(lowData && (component === "ownerRating" || component === "comfort")),
  ).sort(
    (a, b) =>
      weights[b] * (100 - scores[b]) - weights[a] * (100 - scores[a]) ||
      scores[a] - scores[b] ||
      SCORE_COMPONENTS.indexOf(a) - SCORE_COMPONENTS.indexOf(b),
  );

  const cons: string[] = [];
  const first = candidates[0];
  if (first) {
    cons.push(describeComponent(first, "con", candidate, scores[first], summary));
  }
  if (lowData) {
    cons.push(lowDataReason(summary.count));
  } else {
    const second = candidates[1];
    if (second) {
      cons.push(describeComponent(second, "con", candidate, scores[second], summary));
    }
  }
  return cons;
}

/* -------------------------------------------------------------------------- */
/* Ranking                                                                    */
/* -------------------------------------------------------------------------- */

export type RankedCar = {
  rank: number;
  car: CarSnapshot;
  variant: VariantSnapshot;
  chosenPrice: PriceSnapshot;
  selectedYear: number;
  isDemo: boolean;
  isOutdated: boolean;
  priceAgeDays: number;
  overallScore: number;
  componentScores: Record<ScoreComponent, number>;
  ownerRating: OwnerRatingSummary;
  pros: string[];
  cons: string[];
  typicalIssues: IssueSnapshot[];
  valueIndex: number;
  benefitScore: number;
};

/**
 * Best benefit-per-euro index across all variants in the catalog, using each
 * variant's newest model year. Passing this benchmark to rankCandidates makes
 * value-for-money scores comparable across search filters, detail and compare.
 */
export function buildValueBenchmark(dataset: readonly CarSnapshot[]): number {
  let max = 0;
  for (const car of dataset) {
    for (const variant of car.variants) {
      const prices = [...latestPriceByYear(variant.prices).values()];
      if (prices.length === 0) continue;
      const newest = prices.reduce((best, price) => (price.modelYear > best.modelYear ? price : best));
      const metrics = computeBaseMetrics({ car, variant, price: newest });
      if (metrics.valueIndex > max) max = metrics.valueIndex;
    }
  }
  return max;
}

export function rankCandidates(
  candidates: readonly Candidate[],
  style: Style,
  now: Date = new Date(),
  valueBenchmarkIndex?: number,
): RankedCar[] {
  if (candidates.length === 0) return [];

  const weights = STYLE_WEIGHTS[style];
  const bases = candidates.map((candidate) => computeBaseMetrics(candidate));
  const maxValueIndex =
    valueBenchmarkIndex !== undefined
      ? valueBenchmarkIndex
      : bases.reduce((max, base) => Math.max(max, base.valueIndex), 0);

  const scored = bases.map((base) => {
    const { candidate, ownerRating } = base;
    const value = maxValueIndex > 0 ? clampScore((base.valueIndex / maxValueIndex) * 100) : 0;
    const rawScores: Record<ScoreComponent, number> = { ...base.scores, value };

    const overallScore = round2(
      SCORE_COMPONENTS.reduce((sum, component) => sum + rawScores[component] * (weights[component] / 100), 0),
    );

    const componentScores = Object.fromEntries(
      SCORE_COMPONENTS.map((component) => [component, round2(rawScores[component])]),
    ) as Record<ScoreComponent, number>;

    return {
      rank: 0,
      car: candidate.car,
      variant: candidate.variant,
      chosenPrice: candidate.price,
      selectedYear: candidate.price.modelYear,
      isDemo: candidate.car.isDemo || candidate.variant.isDemo || candidate.price.isDemo,
      isOutdated: isPriceOutdated(candidate.price.date, now),
      priceAgeDays: priceAgeInDays(candidate.price.date, now),
      overallScore,
      componentScores,
      ownerRating,
      pros: buildPros(candidate, style, componentScores, ownerRating),
      cons: buildCons(candidate, style, componentScores, ownerRating),
      typicalIssues: sortIssues(candidate.variant.issues).slice(0, 3),
      valueIndex: round2(base.valueIndex),
      benefitScore: round2(base.benefitScore),
    } satisfies RankedCar;
  });

  scored.sort(
    (a, b) =>
      b.overallScore - a.overallScore ||
      b.ownerRating.count - a.ownerRating.count ||
      a.chosenPrice.medianEur - b.chosenPrice.medianEur ||
      a.variant.id.localeCompare(b.variant.id),
  );

  return scored.map((result, index) => ({ ...result, rank: index + 1 }));
}

export type SearchOutcome = {
  style: Style;
  candidateCount: number;
  results: RankedCar[];
  /** True when free-text vehicle terms matched nothing and were dropped to show parsed-filter results. */
  fallbackUsed: boolean;
};

export function searchCars(
  dataset: readonly CarSnapshot[],
  filters: SearchFilters,
  now: Date = new Date(),
  valueBenchmarkIndex: number = buildValueBenchmark(dataset),
): SearchOutcome {
  const candidates = buildCandidates(dataset, filters);
  const results = rankCandidates(candidates, filters.style, now, valueBenchmarkIndex);
  return { style: filters.style, candidateCount: candidates.length, results, fallbackUsed: false };
}

/**
 * Runs searchCars and, when only the free-text vehicle terms eliminated every
 * result, retries with the parsed filters (budget, fuel, year, style, …) so the
 * buyer still sees relevant cars instead of an empty page.
 */
export function searchCarsWithFallback(
  dataset: readonly CarSnapshot[],
  filters: SearchFilters,
  now: Date = new Date(),
  valueBenchmarkIndex: number = buildValueBenchmark(dataset),
): SearchOutcome {
  const first = searchCars(dataset, filters, now, valueBenchmarkIndex);
  if (first.results.length > 0 || !filters.text) return first;

  const withoutText: SearchFilters = { ...filters };
  delete withoutText.text;
  const second = searchCars(dataset, withoutText, now, valueBenchmarkIndex);
  if (second.results.length === 0) return first;
  return { ...second, style: filters.style, fallbackUsed: true };
}

/**
 * Scores a specific set of variant + model-year pairs together, e.g. for the
 * compare page or the detail page. Value for money is relative to this set.
 */
export function scoreSelection(
  dataset: readonly CarSnapshot[],
  selection: readonly SelectionItem[],
  style: Style,
  now: Date = new Date(),
): RankedCar[] {
  const candidates: Candidate[] = [];
  const seen = new Set<string>();

  for (const item of selection) {
    const key = `${item.variantId}:${item.modelYear}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const found = findVariantContext(dataset, item.variantId);
    if (!found) continue;
    const price = latestPriceByYear(found.variant.prices).get(item.modelYear);
    if (price) candidates.push({ car: found.car, variant: found.variant, price });
  }

  return rankCandidates(candidates, style, now, buildValueBenchmark(dataset));
}

export function findVariantContext(
  dataset: readonly CarSnapshot[],
  variantId: string,
): { car: CarSnapshot; variant: VariantSnapshot } | null {
  for (const car of dataset) {
    const variant = car.variants.find((entry) => entry.id === variantId);
    if (variant) return { car, variant };
  }
  return null;
}
