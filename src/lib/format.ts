const numberFormatter = new Intl.NumberFormat("sr-RS");
const decimalFormatter = new Intl.NumberFormat("sr-RS", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const dateFormatter = new Intl.DateTimeFormat("sr-RS", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
});

/** 13000 -> "13.000 €" */
export function formatEur(value: number): string {
  return `${numberFormatter.format(value)} €`;
}

/** 185000 -> "185.000" */
export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** 10.5 -> "10,5" (Serbian decimal comma) */
export function formatDecimal(value: number): string {
  return decimalFormatter.format(value);
}

/** 185000 -> "185.000 km" */
export function formatKm(value: number): string {
  return `${formatNumber(value)} km`;
}

export function formatDate(value: Date): string {
  return dateFormatter.format(value);
}

/** Equipment is stored as a semicolon-separated string in the database. */
export function splitEquipment(equipment: string): string[] {
  return equipment
    .split(";")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function joinEquipment(items: string[]): string {
  return items
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .join("; ");
}
