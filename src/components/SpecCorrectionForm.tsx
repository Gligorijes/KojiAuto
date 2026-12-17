"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { submitSpecCorrectionAction } from "@/actions/corrections";
import { ActionMessage } from "@/components/form/ActionMessage";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { TextareaField } from "@/components/form/TextareaField";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";
import { useResetKeyOnError } from "@/lib/use-reset-key";

export type SpecCorrectionFieldOption = {
  field: string;
  label: string;
  currentValue: string;
  hint: string;
};

export function SpecCorrectionForm({
  variantId,
  fields,
}: {
  variantId: string;
  fields: SpecCorrectionFieldOption[];
}) {
  const [state, formAction] = useActionState(submitSpecCorrectionAction, INITIAL_ACTION_STATE);
  const formKey = useResetKeyOnError(state);
  const [selectedField, setSelectedField] = useState(state.values?.field ?? "");
  const values = state.values;
  const errors = state.fieldErrors ?? {};
  const active = fields.find((option) => option.field === selectedField);

  const val = (key: string, fallback: string): string => values?.[key] ?? fallback;

  if (state.status === "success") {
    return (
      <div className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
        <ActionMessage state={state} />
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={`/automobili/${variantId}`} className={primaryButtonClass}>
            Nazad na automobil
          </Link>
          <Link href="/" className={secondaryButtonClass}>
            Na pretragu
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      key={formKey}
      action={formAction}
      className="rounded-[28px] border border-line bg-surface p-5 shadow-[0_20px_50px_-45px_rgba(19,37,30,0.5)] sm:p-6"
    >
      <input type="hidden" name="variantId" value={variantId} />
      {state.status === "error" ? <ActionMessage state={state} className="mb-5" /> : null}

      <div className="grid gap-4">
        <SelectField
          name="field"
          label="Koje polje želite da ispravite?"
          required
          value={selectedField}
          onChange={(event) => setSelectedField(event.target.value)}
          error={errors.field}
        >
          <option value="">Izaberite polje…</option>
          {fields.map((option) => (
            <option key={option.field} value={option.field}>
              {option.label}
            </option>
          ))}
        </SelectField>

        {active ? (
          <div className="rounded-2xl bg-paper/70 px-4 py-3 text-xs leading-5 text-muted">
            <p>
              <span className="font-semibold text-ink">Trenutna vrednost:</span>{" "}
              <span className="break-words text-ink/85">{active.currentValue || "—"}</span>
            </p>
            <p className="mt-1">{active.hint}</p>
          </div>
        ) : (
          <p className="text-xs leading-5 text-muted">
            Izaberite polje da vidite trenutnu vrednost i uputstvo za unos.
          </p>
        )}

        <TextareaField
          name="proposedValue"
          label="Predložena vrednost"
          required
          rows={active?.field === "equipment" ? 4 : 2}
          maxLength={2000}
          placeholder={
            active
              ? `Unesite ispravnu vrednost za „${active.label}“`
              : "Prvo izaberite polje koje ispravljate"
          }
          defaultValue={val("proposedValue", "")}
          error={errors.proposedValue}
        />

        <Field
          name="sourceUrl"
          label="URL izvora koji dokazuje ispravku"
          type="url"
          required
          placeholder="https://..."
          defaultValue={val("sourceUrl", "")}
          error={errors.sourceUrl}
          hint="Npr. stranica proizvođača, katalog, tehnički pregled ili proveren izvor. Bez izvora predlog ne možemo prihvatiti."
        />

        <TextareaField
          name="note"
          label="Napomena (opciono)"
          rows={2}
          maxLength={500}
          placeholder="Dodatno objašnjenje za administratora."
          defaultValue={val("note", "")}
          error={errors.note}
        />

        <Field
          name="email"
          label="Email (opciono)"
          type="email"
          placeholder="npr. petar@example.com"
          defaultValue={val("email", "")}
          error={errors.email}
          hint="Ne prikazuje se javno. Koristimo ga samo ako treba da vas kontaktiramo u vezi sa predlogom."
        />
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-line/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-xs leading-5 text-muted">
          Predlog ide administratoru na proveru. Ako ga prihvati, podatak se ažurira i kao izvor se
          upisuje URL koji ste naveli.
        </p>
        <SubmitButton pendingLabel="Šaljem predlog…">Pošalji predlog ispravke</SubmitButton>
      </div>
    </form>
  );
}
