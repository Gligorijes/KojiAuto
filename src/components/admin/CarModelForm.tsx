"use client";

import { useActionState } from "react";
import { createCarModelAction, updateCarModelAction } from "@/actions/admin-cars";
import { ActionMessage } from "@/components/form/ActionMessage";
import { Field } from "@/components/form/Field";
import { SubmitButton } from "@/components/form/SubmitButton";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";

export type CarModelFormInitial = {
  make: string;
  model: string;
  generation: string;
  productionFrom: number;
  productionTo: number;
  sourceUrl: string | null;
  sourceCheckedAt?: string | null;
};

export function CarModelForm({
  mode,
  carId,
  initial,
  isDemo = false,
  defaultSourceCheckedDate = "",
}: {
  mode: "create" | "edit";
  carId?: string;
  initial?: CarModelFormInitial;
  isDemo?: boolean;
  defaultSourceCheckedDate?: string;
}) {
  const [state, formAction] = useActionState(
    mode === "create" ? createCarModelAction : updateCarModelAction,
    INITIAL_ACTION_STATE,
  );
  const errors = state.fieldErrors ?? {};
  const values = state.values;
  const currentYear = new Date().getFullYear() + 1;

  const val = (key: string, fallback: string): string => values?.[key] ?? fallback;

  return (
    <form
      action={formAction}
      className="rounded-[28px] border border-line bg-surface p-5 sm:p-6"
    >
      {mode === "edit" && carId ? <input type="hidden" name="id" value={carId} /> : null}
      {state.status !== "idle" ? <ActionMessage state={state} className="mb-5" /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="make"
          label="Marka"
          required
          maxLength={60}
          placeholder="npr. Volkswagen"
          defaultValue={val("make", initial?.make ?? "")}
          error={errors.make}
        />
        <Field
          name="model"
          label="Model"
          required
          maxLength={80}
          placeholder="npr. Golf"
          defaultValue={val("model", initial?.model ?? "")}
          error={errors.model}
        />
        <Field
          name="generation"
          label="Generacija"
          required
          maxLength={80}
          placeholder="npr. VII (Mk7)"
          defaultValue={val("generation", initial?.generation ?? "")}
          error={errors.generation}
          hint="Npr. VII (Mk7), F30, III (TL)"
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            name="productionFrom"
            label="Proizvodnja od"
            type="number"
            inputMode="numeric"
            min={1950}
            max={currentYear}
            step={1}
            required
            placeholder="2012"
            defaultValue={val("productionFrom", initial ? String(initial.productionFrom) : "")}
            error={errors.productionFrom}
          />
          <Field
            name="productionTo"
            label="Proizvodnja do"
            type="number"
            inputMode="numeric"
            min={1950}
            max={currentYear}
            step={1}
            required
            placeholder="2020"
            defaultValue={val("productionTo", initial ? String(initial.productionTo) : "")}
            error={errors.productionTo}
          />
        </div>
        <Field
          name="sourceUrl"
          label="URL izvora podataka"
          type="url"
          required={!isDemo}
          placeholder="https://..."
          defaultValue={val("sourceUrl", initial?.sourceUrl ?? "")}
          error={errors.sourceUrl}
          hint={
            isDemo
              ? "DEMO model: izvor nije obavezan. Izmene ovog modela ostaju označene kao DEMO."
              : "Obavezno za stvarne podatke — npr. zvanična specifikacija ili katalog proizvođača."
          }
        />
        <Field
          name="sourceCheckedAt"
          label="Datum provere izvora"
          type="date"
          required={!isDemo}
          defaultValue={val(
            "sourceCheckedAt",
            initial?.sourceCheckedAt ?? (isDemo ? "" : defaultSourceCheckedDate),
          )}
          error={errors.sourceCheckedAt}
          hint={
            isDemo
              ? "Opciono za DEMO model."
              : "Kada je izvor poslednji put proveren? Prikazuje se na stranici automobila."
          }
        />
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-line/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-xs leading-5 text-muted">
          {mode === "create"
            ? "Novo vozilo se čuva kao stvarni podatak (bez DEMO oznake). Nakon kreiranja dodajte bar jednu varijantu i cenu."
            : isDemo
              ? "Izmena DEMO modela ne uklanja DEMO oznaku i ne utiče na druge modele."
              : "Stvarni podaci moraju imati URL izvora."}
        </p>
        <SubmitButton pendingLabel="Čuvanje…">
          {mode === "create" ? "Kreiraj vozilo" : "Sačuvaj model"}
        </SubmitButton>
      </div>
    </form>
  );
}
