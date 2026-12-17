import type { ZodError } from "zod";

/** Raw string value of a form field (empty string when missing). */
export function rawFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** Trimmed string value of a form field. */
export function formText(formData: FormData, key: string): string {
  return rawFormValue(formData, key).trim();
}

/** Number value of a form field; blank input becomes NaN so Zod reports "mora biti broj". */
export function formNumber(formData: FormData, key: string): number {
  const raw = formText(formData, key);
  if (raw === "") return Number.NaN;
  return Number(raw);
}

export function snapshotFormValues(formData: FormData, keys: readonly string[]): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of keys) values[key] = rawFormValue(formData, key);
  return values;
}

/** First Serbian Zod message per field path, keyed by the first path segment. */
export function fieldErrorsFromZod(error: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

/** "2026-12-17" -> Date at local noon (avoids timezone day shifts in date inputs). */
export function parseDateInput(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(Number.NaN);
  const [year, month, day] = value.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) return new Date(Number.NaN);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

/** Today's local date in YYYY-MM-DD form, for default values of date inputs. */
export function todayInputValue(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Date -> YYYY-MM-DD in local time for date input default values. */
export function dateToInputValue(date: Date): string {
  return todayInputValue(date);
}
