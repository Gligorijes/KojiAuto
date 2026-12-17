"use client";

import { useEffect, useState } from "react";
import { readCompareItems, subscribeCompare, type CompareItem } from "@/lib/compare-storage";

/** Reads the compare selection after mount and stays in sync across tabs/components. */
export function useCompareItems(): CompareItem[] {
  const [items, setItems] = useState<CompareItem[]>([]);

  useEffect(() => {
    const update = (): void => setItems(readCompareItems());
    update();
    return subscribeCompare(update);
  }, []);

  return items;
}
