"use client";

import { useActionState, useState } from "react";
import { createSavedSearchAction } from "@/actions/saved-searches";
import { ActionMessage } from "@/components/form/ActionMessage";
import { Field } from "@/components/form/Field";
import { SubmitButton } from "@/components/form/SubmitButton";
import { secondaryButtonClass } from "@/components/form/styles";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";

function SaveSearchInner({
  query,
  resultCount,
  onClose,
}: {
  query: string;
  resultCount: number;
  onClose: () => void;
}) {
  const [state, formAction] = useActionState(createSavedSearchAction, INITIAL_ACTION_STATE);

  if (state.status === "success") {
    return (
      <div className="space-y-3">
        <ActionMessage state={state} />
        <button type="button" onClick={onClose} className={secondaryButtonClass}>
          Zatvori
        </button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="query" value={query} />
      {state.status === "error" ? <ActionMessage state={state} /> : null}
      <Field
        name="email"
        label="Email za obaveštenja"
        type="email"
        autoComplete="email"
        required
        placeholder="npr. petar@example.com"
        defaultValue={state.values?.email ?? ""}
        error={state.fieldErrors?.email}
        hint={`Poslaćemo potvrdu i link za upravljanje pretragom. Trenutno odgovara ${resultCount} rezultata. Kada se pojavi novi auto ili se promeni cena, dobićete email.`}
      />
      <div className="flex flex-wrap gap-2">
        <SubmitButton pendingLabel="Čuvam pretragu…">Sačuvaj pretragu</SubmitButton>
        <button type="button" onClick={onClose} className={secondaryButtonClass}>
          Otkaži
        </button>
      </div>
      <p className="text-[11px] leading-5 text-muted">
        Email koristimo samo za obaveštenja o ovoj pretrazi i možete se odjaviti u svakom trenutku
        linkom u emailu. Ne prosleđujemo ga trećim licima.
      </p>
    </form>
  );
}

export function SaveSearchForm({ query, resultCount }: { query: string; resultCount: number }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={secondaryButtonClass}>
        Sačuvaj pretragu i primi obaveštenja
      </button>
    );
  }

  return (
    <div className="w-full rounded-2xl border border-line bg-surface p-4 sm:max-w-xl">
      <p className="mb-3 text-sm font-semibold text-ink">Sačuvaj ovu pretragu</p>
      <SaveSearchInner query={query} resultCount={resultCount} onClose={() => setOpen(false)} />
    </div>
  );
}
