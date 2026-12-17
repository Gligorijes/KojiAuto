"use client";

import { primaryButtonClass } from "@/components/form/styles";

/** Opens the browser print dialog; "Save as PDF" produces a PDF of the report. */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={primaryButtonClass}>
      Štampaj / sačuvaj kao PDF
    </button>
  );
}
