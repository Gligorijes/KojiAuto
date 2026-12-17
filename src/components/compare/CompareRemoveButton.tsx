"use client";

import { useRouter } from "next/navigation";
import {
  compareHref,
  readCompareItems,
  removeCompareItem,
  type CompareItem,
} from "@/lib/compare-storage";

/** Removes one car from the localStorage selection and refreshes the compare URL. */
export function CompareRemoveButton({
  item,
  className = "",
}: {
  item: CompareItem;
  className?: string;
}) {
  const router = useRouter();

  function handleRemove(): void {
    removeCompareItem(item.variantId, item.modelYear);
    const remaining = readCompareItems();
    if (remaining.length >= 2) {
      router.push(compareHref(remaining));
    } else {
      router.push("/poredjenje");
    }
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleRemove}
      className={`inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:border-ember hover:text-ember ${className}`}
      aria-label={`Ukloni ${item.label} iz poređenja`}
    >
      × Ukloni
    </button>
  );
}
