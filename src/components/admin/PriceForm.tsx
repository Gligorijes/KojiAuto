"use client";

import { useActionState } from "react";
import { savePriceAction } from "@/actions/admin-prices";
import { ActionMessage } from "@/components/form/ActionMessage";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";
import { useResetKeyOnError } from "@/lib/use-reset-key";

export type PriceVariantOption = {
  id: string;
  label: string;
};

export function PriceForm({
  variants,
  defaultDate,
}: {
  variants: PriceVariantOption[];
  defaultDate: string;
}) {
  const [state, formAction] = useActionState(savePriceAction, INITIAL_ACTION_STATE);
  const formKey = useResetKeyOnError(state);
  const errors = state.fieldErrors ?? {};
  const values = state.values;
  const currentYear = new Date().getFullYear() + 1;

  const val = (key: string, fallback: string): string => values?.[key] ?? fallback;

  return (
    <div className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Ručni unos</p>
      <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
        Unesi cenu za varijantu
      </h2>
      <p className="mt-1.5 text-sm leading-6 text-muted">
        Unosi se stvarna cena (bez DEMO oznake). Za svako godište se čuva novi snimak, a u
        pretrazi se koristi najnoviji snimak za to godište.
      </p>

      <form key={formKey} action={formAction} className="mt-5">
        {state.status !== "idle" ? <ActionMessage state={state} className="mb-5" /> : null}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SelectField
            name="variantId"
            label="Varijanta"
            required
            defaultValue={val("variantId", "")}
            error={errors.variantId}
            className="sm:col-span-2 lg:col-span-3"
          >
            <option value="">Izaberite varijantu…</option>
            {variants.map((variant) => (
              <option key={variant.id} value={variant.id}>
                {variant.label}
              </option>
            ))}
          </SelectField>

          <Field
            name="modelYear"
            label="Godište"
            type="number"
            inputMode="numeric"
            min={1950}
            max={currentYear}
            step={1}
            required
            placeholder="npr. 2018"
            defaultValue={val("modelYear", "")}
            error={errors.modelYear}
          />
          <Field
            name="adsCount"
            label="Broj oglasa"
            type="number"
            inputMode="numeric"
            min={0}
            max={1_000_000}
            step={1}
            required
            placeholder="npr. 12"
            defaultValue={val("adsCount", "")}
            error={errors.adsCount}
          />
          <Field
            name="date"
            label="Datum cene"
            type="date"
            required
            defaultValue={val("date", defaultDate)}
            error={errors.date}
            hint="Cene starije od 30 dana dobijaju oznaku „Zastarelo“."
          />
          <Field
            name="minEur"
            label="Minimalna cena (€)"
            type="number"
            inputMode="numeric"
            min={0}
            max={10_000_000}
            step={50}
            required
            placeholder="npr. 9800"
            defaultValue={val("minEur", "")}
            error={errors.minEur}
          />
          <Field
            name="medianEur"
            label="Medijana cene (€)"
            type="number"
            inputMode="numeric"
            min={0}
            max={10_000_000}
            step={50}
            required
            placeholder="npr. 11000"
            defaultValue={val("medianEur", "")}
            error={errors.medianEur}
            hint="Medijana je referentna cena za budžet u pretrazi."
          />
          <Field
            name="maxEur"
            label="Maksimalna cena (€)"
            type="number"
            inputMode="numeric"
            min={0}
            max={10_000_000}
            step={50}
            required
            placeholder="npr. 12300"
            defaultValue={val("maxEur", "")}
            error={errors.maxEur}
          />
          <Field
            name="source"
            label="Izvor cene"
            type="text"
            required
            maxLength={120}
            placeholder="npr. Ručni unos"
            defaultValue={val("source", "Ručni unos")}
            error={errors.source}
            hint="Kratak naziv izvora koji će biti prikazan uz cenu."
          />
          <Field
            name="region"
            label="Region (opciono)"
            type="text"
            maxLength={80}
            placeholder="npr. Beograd, Novi Sad"
            defaultValue={val("region", "")}
            error={errors.region}
            hint="Ako cena važi za ceo region, ostavite prazno."
          />
          <Field
            name="sourceUrl"
            label="URL izvora cene"
            type="url"
            required
            placeholder="https://..."
            defaultValue={val("sourceUrl", "")}
            error={errors.sourceUrl}
            hint="Obavezno za stvarne cene — link ka izvoru ili evidenciji cena."
            className="sm:col-span-2 lg:col-span-3"
          />
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-line/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-xs leading-5 text-muted">
            Cena se upisuje kao stvarni podatak (<code className="rounded bg-paper px-1 text-[11px]">isDemo: false</code>)
            i zahteva URL izvora. DEMO cene se ne mogu uređivati ovde.
          </p>
          <SubmitButton pendingLabel="Upisujem cenu…">Sačuvaj cenu</SubmitButton>
        </div>
      </form>
    </div>
  );
}
