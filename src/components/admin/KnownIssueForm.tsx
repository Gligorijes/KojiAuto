"use client";

import { useActionState } from "react";
import { createKnownIssueAction } from "@/actions/admin-cars";
import { ActionMessage } from "@/components/form/ActionMessage";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { TextareaField } from "@/components/form/TextareaField";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";
import type { Severity } from "@/lib/domain";
import { severityLabels } from "@/lib/labels";
import { useResetKeyOnError } from "@/lib/use-reset-key";

const SEVERITIES: Severity[] = ["low", "medium", "high"];

export function KnownIssueForm({
  carModelId,
  variants,
  defaultSourceCheckedDate,
}: {
  carModelId: string;
  variants: Array<{ id: string; label: string }>;
  defaultSourceCheckedDate: string;
}) {
  const [state, formAction] = useActionState(createKnownIssueAction, INITIAL_ACTION_STATE);
  const formKey = useResetKeyOnError(state);
  const errors = state.fieldErrors ?? {};
  const values = state.values;

  const val = (key: string, fallback: string): string => values?.[key] ?? fallback;

  return (
    <form key={formKey} action={formAction}>
      <input type="hidden" name="carModelId" value={carModelId} />
      {state.status !== "idle" ? <ActionMessage state={state} className="mb-5" /> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field
          name="title"
          label="Naslov kvara"
          required
          maxLength={120}
          placeholder="npr. Curenje ulja na hladnjaku ulja"
          defaultValue={val("title", "")}
          error={errors.title}
          className="sm:col-span-2"
        />
        <SelectField
          name="severity"
          label="Ozbiljnost"
          required
          defaultValue={val("severity", "medium")}
          error={errors.severity}
        >
          {SEVERITIES.map((severity) => (
            <option key={severity} value={severity}>
              {severityLabels[severity]} rizik
            </option>
          ))}
        </SelectField>
        <Field
          name="estimatedRepairCostEur"
          label="Procenjeni trošak popravke (€)"
          type="number"
          inputMode="numeric"
          min={0}
          max={100_000}
          step={10}
          required
          placeholder="npr. 250"
          defaultValue={val("estimatedRepairCostEur", "")}
          error={errors.estimatedRepairCostEur}
        />
        <SelectField
          name="variantId"
          label="Na šta se odnosi"
          defaultValue={val("variantId", "")}
          error={errors.variantId}
          hint="Cela generacija ili samo određena varijanta (motor/menjač)."
          className="sm:col-span-2 lg:col-span-2"
        >
          <option value="">Cela generacija</option>
          {variants.map((variant) => (
            <option key={variant.id} value={variant.id}>
              Samo varijanta: {variant.label}
            </option>
          ))}
        </SelectField>
        <Field
          name="mileageRange"
          label="Tipična kilometraža pojave (opciono)"
          type="text"
          maxLength={120}
          placeholder="npr. 150.000–220.000 km"
          defaultValue={val("mileageRange", "")}
          error={errors.mileageRange}
          hint="Kada se kvar najčešće javlja. Koristi se u checklisti za pregled polovnjaka."
          className="sm:col-span-2 lg:col-span-2"
        />
        <Field
          name="sourceCheckedAt"
          label="Datum provere izvora"
          type="date"
          required
          defaultValue={val("sourceCheckedAt", defaultSourceCheckedDate)}
          error={errors.sourceCheckedAt}
        />
        <TextareaField
          name="description"
          label="Opis kvara"
          required
          rows={3}
          maxLength={1500}
          placeholder="Kako se kvar manifestuje, na kojoj kilometraži i šta proveriti pri kupovini."
          defaultValue={val("description", "")}
          error={errors.description}
          className="sm:col-span-2 lg:col-span-3"
        />
        <Field
          name="sourceUrl"
          label="URL izvora kvara"
          type="url"
          required
          placeholder="https://..."
          defaultValue={val("sourceUrl", "")}
          error={errors.sourceUrl}
          hint="Obavezno za stvarne kvarove — link ka servisnoj dokumentaciji, statistici ili proverenom izvoru."
          className="sm:col-span-2 lg:col-span-3"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        <SubmitButton pendingLabel="Dodajem kvar…">Dodaj poznati kvar</SubmitButton>
      </div>
    </form>
  );
}
