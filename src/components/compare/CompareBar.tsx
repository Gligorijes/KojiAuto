"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { compareHref, MAX_COMPARE_ITEMS, removeCompareItem } from "@/lib/compare-storage";
import { useCompareItems } from "./useCompareItems";

export function CompareBar() {
  const pathname = usePathname();
  const items = useCompareItems();

  if (pathname.startsWith("/admin") || pathname.startsWith("/poredjenje")) return null;
  if (items.length === 0) return null;

  const ready = items.length >= 2;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-5">
      <div
        className="mx-auto flex max-w-4xl flex-col gap-3 rounded-2xl border border-white/10 bg-forest p-3.5 text-white shadow-[0_24px_60px_-20px_rgba(19,37,30,0.75)] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"
        role="region"
        aria-label="Izabrani automobili za poređenje"
      >
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">
            Poređenje ({items.length}/{MAX_COMPARE_ITEMS})
          </p>
          <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1.5 text-sm">
            {items.map((item) => (
              <li
                key={`${item.variantId}:${item.modelYear}`}
                className="flex max-w-full items-center gap-1.5"
              >
                <span className="truncate">{item.label}</span>
                <button
                  type="button"
                  onClick={() => removeCompareItem(item.variantId, item.modelYear)}
                  aria-label={`Ukloni ${item.label} iz poređenja`}
                  className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 text-sm leading-none text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>

        {ready ? (
          <Link
            href={compareHref(items)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-ember px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#bf4d21]"
          >
            Uporedi ({items.length})
            <span aria-hidden>→</span>
          </Link>
        ) : (
          <span className="inline-flex shrink-0 items-center justify-center rounded-full border border-white/20 px-4 py-2.5 text-xs font-medium text-white/75">
            Izaberite još 1 automobil za poređenje
          </span>
        )}
      </div>
    </div>
  );
}
