import type { Body, Fuel, Gearbox, Severity, Style } from "./domain";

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

function labelFrom<T extends string>(labels: Record<T, string>, value: string): string {
  return labels[value as T] ?? value;
}

export const fuelLabel = (value: string): string => labelFrom(fuelLabels, value);
export const gearboxLabel = (value: string): string => labelFrom(gearboxLabels, value);
export const bodyLabel = (value: string): string => labelFrom(bodyLabels, value);
export const severityLabel = (value: string): string => labelFrom(severityLabels, value);
export const styleLabel = (value: string): string => labelFrom(styleLabels, value);
