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

export type PluralForms = {
  one: string;
  few: string;
  many: string;
};

/** Serbian plural: 1 osvrt, 2 osvrta, 5 osvrta, 11 osvrta, 21 osvrt. */
export function plural(count: number, forms: PluralForms): string {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} ${forms.one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} ${forms.few}`;
  return `${count} ${forms.many}`;
}

export const REVIEW_FORMS: PluralForms = { one: "osvrt", few: "osvrta", many: "osvrta" };
export const CAR_FORMS: PluralForms = { one: "automobil", few: "automobila", many: "automobila" };
export const VARIANT_FORMS: PluralForms = { one: "varijanta", few: "varijante", many: "varijanti" };
export const ISSUE_FORMS: PluralForms = { one: "kvar", few: "kvara", many: "kvarova" };
export const EQUIPMENT_FORMS: PluralForms = { one: "stavka", few: "stavke", many: "stavki" };
export const ADS_FORMS: PluralForms = { one: "oglas", few: "oglasa", many: "oglasa" };
export const DAY_FORMS: PluralForms = { one: "dan", few: "dana", many: "dana" };

export function reviewsCount(count: number): string {
  return plural(count, REVIEW_FORMS);
}

/** "10,5 l/100 km" for liquid fuels, "16,0 kWh/100 km" for electric cars. */
export function formatConsumption(value: number, fuel?: string): string {
  return `${formatDecimal(value)} ${fuel === "electric" ? "kWh" : "l"}/100 km`;
}

/** "1.250 kg" */
export function formatKg(value: number): string {
  return `${formatNumber(value)} kg`;
}
