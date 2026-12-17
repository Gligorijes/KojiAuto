"use client";

import { useActionState } from "react";
import { importPricesCsvAction } from "@/actions/admin-prices";
import { ActionMessage } from "@/components/form/ActionMessage";
import { SubmitButton } from "@/components/form/SubmitButton";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";

export function CsvImportForm() {
  const [state, formAction] = useActionState(importPricesCsvAction, INITIAL_ACTION_STATE);

  return (
    <form action={formAction} className="mt-5">
      {state.status !== "idle" ? <ActionMessage state={state} className="mb-5" /> : null}
      <label htmlFor="csv-file" className="block text-sm font-semibold text-ink">
        CSV fajl
      </label>
      <input
        id="csv-file"
        name="file"
        type="file"
        accept=".csv,text/csv"
        required
        className="mt-1.5 block w-full cursor-pointer rounded-xl border border-dashed border-line bg-paper/50 px-3.5 py-3 text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-forest file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-moss"
      />
      <p className="mt-1.5 text-xs leading-5 text-muted">
        Najviše 500 redova i 512 KB. Ako bilo koji red ima grešku, ništa se ne upisuje u bazu.
      </p>
      <div className="mt-4">
        <SubmitButton className="w-full" pendingLabel="Uvozim cene…">
          Uvezi cene iz CSV-a
        </SubmitButton>
      </div>
    </form>
  );
}
