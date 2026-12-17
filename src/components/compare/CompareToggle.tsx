"use client";

import { useState } from "react";
import {
  addCompareItem,
  MAX_COMPARE_ITEMS,
  removeCompareItem,
  sameCompareItem,
} from "@/lib/compare-storage";
import { useCompareItems } from "./useCompareItems";

export function CompareToggle({
  variantId,
  modelYear,
  label,
  className = "",
}: {
  variantId: string;
  modelYear: number;
  label: string;
  className?: string;
}) {
  const items = useCompareItems();
  const selected = items.some((item) => sameCompareItem(item, { variantId, modelYear }));
  const [hint, setHint] = useState<string | null>(null);

  function handleClick(): void {
    if (selected) {
      removeCompareItem(variantId, modelYear);
      setHint(null);
      return;
    }
    const result = addCompareItem({ variantId, modelYear, label });
    if (result.full) {
      setHint(`Najviše ${MAX_COMPARE_ITEMS} automobila mogu da se porede. Uklonite jedan iz trake ispod.`);
    } else {
      setHint(null);
    }
  }

  return (
    <div className={`inline-flex flex-col items-start gap-1 ${className}`}>
      <button
        type="button"
        aria-pressed={selected}
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
          selected
            ? "border-forest bg-mint text-forest"
            : "border-line bg-surface text-ink hover:border-moss hover:text-forest"
        }`}
      >
        <span aria-hidden>{selected ? "✓" : "+"}</span>
        {selected ? "U poređenju" : "Dodaj u poređenje"}
      </button>
      {hint ? (
        <span role="status" className="max-w-xs text-[11px] leading-4 text-ember">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
