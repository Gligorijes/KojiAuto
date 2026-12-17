import type { Body, Fuel, Gearbox, RatingKey, Severity, Style } from "./domain";
import type { ScoreComponent } from "./ranking-config";

export const fuelLabels: Record<Fuel, string> = {
  petrol: "Benzin",
  diesel: "Dizel",
  hybrid: "Hibrid",
  lpg: "TNG",
  electric: "Električni",
};

export const gearboxLabels: Record<Gearbox, string> = {
  manual: "Manuelni",
  automatic: "Automatski",
};

export const bodyLabels: Record<Body, string> = {
  hatchback: "Hečbek",
  sedan: "Sedan",
  wagon: "Karavan",
  suv: "SUV",
  mpv: "Monovolumen",
  coupe: "Kupe",
};

export const severityLabels: Record<Severity, string> = {
  low: "Nizak",
  medium: "Srednji",
  high: "Visok",
};

export const styleLabels: Record<Style, string> = {
  best_buy: "Najbolja kupovina",
  sporty: "Sportski",
  family: "Porodični",
  city: "Gradski",
  economical: "Ekonomičan",
};

export const styleDescriptions: Record<Style, string> = {
  best_buy: "Uravnotežen izbor: pouzdanost, niski troškovi vožnje i najbolja vrednost za novac.",
  sporty: "Performanse i užitak za volanom, uz solidnu pouzdanost i ocenu vlasnika.",
  family: "Bezbednost, oprema i komfor za svakodnevnu vožnju i putovanja sa porodicom.",
  city: "Praktičan, udoban i ekonomičan automobil za gradsku gužvu i lako parkiranje.",
  economical: "Najniži troškovi vožnje i pouzdanost na prvom mestu, uz dobru vrednost za novac.",
};

export const scoreComponentLabels: Record<ScoreComponent, string> = {
  reliability: "Pouzdanost",
  runningCosts: "Troškovi vožnje",
  value: "Vrednost za novac",
  ownerRating: "Ocena vlasnika",
  safetyEquipment: "Bezbednost i oprema",
  performance: "Performanse",
  comfort: "Komfor",
};

export const ratingLabels: Record<RatingKey, string> = {
  reliability: "Pouzdanost",
  runningCosts: "Troškovi održavanja",
  comfort: "Komfor",
  performance: "Performanse",
  partsAvailability: "Dostupnost delova",
};

function labelFrom<T extends string>(labels: Record<T, string>, value: string): string {
  return labels[value as T] ?? value;
}

export const fuelLabel = (value: string): string => labelFrom(fuelLabels, value);
export const gearboxLabel = (value: string): string => labelFrom(gearboxLabels, value);
export const bodyLabel = (value: string): string => labelFrom(bodyLabels, value);
export const severityLabel = (value: string): string => labelFrom(severityLabels, value);
export const styleLabel = (value: string): string => labelFrom(styleLabels, value);
export const scoreComponentLabel = (value: string): string => labelFrom(scoreComponentLabels, value);
