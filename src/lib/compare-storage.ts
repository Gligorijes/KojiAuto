/**
 * Client-side compare selection (up to 3 cars) persisted in localStorage.
 * Each item is a specific variant + model year, matching the result card.
 */

export const MAX_COMPARE_ITEMS = 3;
export const COMPARE_STORAGE_KEY = "koji-auto:compare";
const COMPARE_EVENT = "koji-auto:compare-changed";

export type CompareItem = {
  variantId: string;
  modelYear: number;
  label: string;
};

function isCompareItem(value: unknown): value is CompareItem {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.variantId === "string" &&
    typeof item.modelYear === "number" &&
    Number.isInteger(item.modelYear) &&
    typeof item.label === "string"
  );
}

export function readCompareItems(): CompareItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(COMPARE_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isCompareItem).slice(0, MAX_COMPARE_ITEMS);
  } catch {
    return [];
  }
}

function persist(items: CompareItem[]): void {
  try {
    window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_COMPARE_ITEMS)));
  } catch {
    // Storage may be unavailable (private mode, quota); comparison simply won't persist.
  }
  window.dispatchEvent(new Event(COMPARE_EVENT));
}

export type AddCompareResult = {
  items: CompareItem[];
  added: boolean;
  full: boolean;
};

export function addCompareItem(item: CompareItem): AddCompareResult {
  const current = readCompareItems();
  const exists = current.some(
    (entry) => entry.variantId === item.variantId && entry.modelYear === item.modelYear,
  );
  if (exists) return { items: current, added: false, full: false };
  if (current.length >= MAX_COMPARE_ITEMS) {
    return { items: current, added: false, full: true };
  }
  const items = [...current, item];
  persist(items);
  return { items, added: true, full: false };
}

export function removeCompareItem(variantId: string, modelYear: number): CompareItem[] {
  const items = readCompareItems().filter(
    (entry) => !(entry.variantId === variantId && entry.modelYear === modelYear),
  );
  persist(items);
  return items;
}

export function subscribeCompare(listener: () => void): () => void {
  window.addEventListener(COMPARE_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(COMPARE_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

export function compareHref(items: readonly CompareItem[]): string {
  const value = items.map((item) => `${item.variantId}:${item.modelYear}`).join(",");
  return `/poredjenje?auta=${value}`;
}

export function sameCompareItem(a: CompareItem, b: Pick<CompareItem, "variantId" | "modelYear">): boolean {
  return a.variantId === b.variantId && a.modelYear === b.modelYear;
}
