/**
 * Canonical string codes stored in the database.
 * Keeping codes language-neutral makes filtering and a later PostgreSQL move simple;
 * Serbian display labels live in src/lib/labels.ts.
 */

export const FUELS = ["petrol", "diesel", "hybrid", "lpg", "electric"] as const;
export type Fuel = (typeof FUELS)[number];

export const GEARBOXES = ["manual", "automatic"] as const;
export type Gearbox = (typeof GEARBOXES)[number];

export const BODIES = ["hatchback", "sedan", "wagon", "suv", "mpv", "coupe"] as const;
export type Body = (typeof BODIES)[number];

export const SEVERITIES = ["low", "medium", "high"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const STYLES = ["best_buy", "sporty", "family", "city", "economical"] as const;
export type Style = (typeof STYLES)[number];

/** Rating keys collected in every owner review. Each rating is an integer from 1 to 5. */
export const RATING_KEYS = [
  "reliability",
  "runningCosts",
  "comfort",
  "performance",
  "partsAvailability",
] as const;
export type RatingKey = (typeof RATING_KEYS)[number];

/** Under this many approved reviews, a car's owner rating is labelled "Malo podataka". */
export const MIN_REVIEWS_FOR_RATING = 5;

/** Price snapshots older than this many days are marked as outdated. */
export const OUTDATED_PRICE_AFTER_DAYS = 30;

export const DAY_MS = 86_400_000;

/** Admin account roles. */
export const ADMIN_ROLES = ["admin", "editor", "moderator"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

/** Variant fields that buyers may suggest correcting. */
export const CORRECTION_FIELDS = [
  "engine",
  "hp",
  "weightKg",
  "zeroTo100Sec",
  "consumptionL100km",
  "safetyRating",
  "equipment",
] as const;
export type CorrectionField = (typeof CORRECTION_FIELDS)[number];

/** Reasons for reporting an abusive or fake review. */
export const REVIEW_REPORT_REASONS = [
  "spam",
  "uvredljivo",
  "lazne_informacije",
  "kopiran_tekst",
  "drugo",
] as const;
export type ReviewReportReason = (typeof REVIEW_REPORT_REASONS)[number];
