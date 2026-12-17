"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { compareHref, readCompareItems } from "@/lib/compare-storage";

/** When /poredjenje is opened from the header, continue to a saved selection if there is one. */
export function CompareEmptyRedirect() {
  const router = useRouter();

  useEffect(() => {
    const items = readCompareItems();
    if (items.length >= 2) {
      router.replace(compareHref(items));
    }
  }, [router]);

  return null;
}
