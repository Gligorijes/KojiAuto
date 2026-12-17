"use client";

import { useActionState } from "react";
import { createVariantAction, updateVariantAction } from "@/actions/admin-cars";
import { ActionMessage } from "@/components/form/ActionMessage";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { TextareaField } from "@/components/form/TextareaField";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";
import { useResetKeyOnError } from "@/lib/use-reset-key";
import { BODIES, FUELS, GEARBOXES } from "@/lib/domain";
import { bodyLabels, fuelLabels, gearboxLabels } from "@/lib/labels";

export type VariantFormInitial = {
  engine: string;
  fuel: string;
  gearbox: string;
  body: string;
  hp: number;
  weightKg: number;
  zeroTo100Sec: number;
  consumptionL100km: number;
  safetyRating: number;
  equipment: string;
  sourceUrl: string | null;
  sourceCheckedAt?: string | null;
};

const SAFETY_CHOICES = [0, 1, 2, 3, 4, 5] as const;

export function VariantForm({
  mode,
  carModelId,
  variantId,
  initial,
  isDemo = false,
  defaultSourceCheckedDate = "",
}: {
  mode: "create" | "edit";
  carModelId: string;
  variantId?: string;
  initial?: VariantFormInitial;
  isDemo?: boolean;
  defaultSourceCheckedDate?: string;
}) {
  const [state, formAction] = useActionState(
    mode === "create" ? createVariantAction : updateVariantAction,
    INITIAL_ACTION_STATE,
  );
  const formKey = useResetKeyOnError(state);
  const errors = state.fieldErrors ?? {};
  const values = state.values;

  const val = (key: string, fallback: string): string => values?.[key] ?? fallback;

  return (
    <form key={formKey} action={formAction}>
      <input type="hidden" name="carModelId" value={carModelId} />
      {mode === "edit" && variantId ? <input type="hidden" name="id" value={variantId} /> : null}
      {state.status !== "idle" ? <ActionMessage state={state} className="mb-5" /> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field
          name="engine"
          label="Motor"
          required
          maxLength={80}
          placeholder="npr. 1.6 TDI"
          defaultValue={val("engine", initial?.engine ?? "")}
          error={errors.engine}
        />
        <SelectField
          name="fuel"
          label="Gorivo"
          required
          defaultValue={val("fuel", initial?.fuel ?? FUELS[0])}
          error={errors.fuel}
        >
          {FUELS.map((fuel) => (
            <option key={fuel} value={fuel}>
              {fuelLabels[fuel]}
            </option>
          ))}
        </SelectField>
        <Field
          name="hp"
          label="Snaga (ks)"
          type="number"
          inputMode="numeric"
          min={30}
          max={2000}
          step={1}
          required
          placeholder="115"
          defaultValue={val("hp", initial ? String(initial.hp) : "")}
          error={errors.hp}
        />
        <SelectField
          name="gearbox"
          label="Menjač"
          required
          defaultValue={val("gearbox", initial?.gearbox ?? GEARBOXES[0])}
          error={errors.gearbox}
        >
          {GEARBOXES.map((gearbox) => (
            <option key={gearbox} value={gearbox}>
              {gearboxLabels[gearbox]}
            </option>
          ))}
        </SelectField>
        <SelectField
          name="body"
          label="Karoserija"
          required
          defaultValue={val("body", initial?.body ?? BODIES[0])}
          error={errors.body}
        >
          {BODIES.map((body) => (
            <option key={body} value={body}>
              {bodyLabels[body]}
            </option>
          ))}
        </SelectField>
        <Field
          name="weightKg"
          label="Masa (kg)"
          type="number"
          inputMode="numeric"
          min={500}
          max={5000}
          step={10}
          required
          placeholder="1300"
          defaultValue={val("weightKg", initial ? String(initial.weightKg) : "")}
          error={errors.weightKg}
        />
        <Field
          name="zeroTo100Sec"
          label="0–100 km/h (s)"
          type="number"
          inputMode="decimal"
          min={2}
          max={40}
          step={0.1}
          required
          placeholder="10.5"
          defaultValue={val("zeroTo100Sec", initial ? String(initial.zeroTo100Sec) : "")}
          error={errors.zeroTo100Sec}
        />
        <Field
          name="consumptionL100km"
          label="Potrošnja (l/100 km)"
          type="number"
          inputMode="decimal"
          min={0}
          max={40}
          step={0.1}
          required
          placeholder="4.1"
          defaultValue={val(
            "consumptionL100km",
            initial ? String(initial.consumptionL100km) : "",
          )}
          error={errors.consumptionL100km}
          hint="Za električne automobile upišite kWh/100 km."
        />
        <SelectField
          name="safetyRating"
          label="Bezbednost (Euro NCAP)"
          required
          defaultValue={val("safetyRating", initial ? String(initial.safetyRating) : "5")}
          error={errors.safetyRating}
        >
          {SAFETY_CHOICES.map((rating) => (
            <option key={rating} value={rating}>
              {rating === 0 ? "0 — nije ocenjeno" : `${rating}/5`}
            </option>
          ))}
        </SelectField>
        <TextareaField
          name="equipment"
          label="Oprema"
          required
          rows={3}
          maxLength={2000}
          placeholder="Klima uređaj; Tempomat; Parking senzori; Multimedija"
          defaultValue={val("equipment", initial?.equipment ?? "")}
          error={errors.equipment}
          hint="Stavke razdvojite tačkom i zapetom (;). Ova lista ulazi u ocenu bezbednosti i opreme."
          className="sm:col-span-2 lg:col-span-3"
        />
        <Field
          name="sourceUrl"
          label="URL izvora specifikacije"
          type="url"
          required={!isDemo}
          placeholder="https://..."
          defaultValue={val("sourceUrl", initial?.sourceUrl ?? "")}
          error={errors.sourceUrl}
          hint={
            isDemo
              ? "DEMO varijanta: izvor nije obavezan i varijanta ostaje DEMO."
              : "Obavezno za stvarne podatke — npr. katalog proizvođača ili tehnička specifikacija."
          }
          className="sm:col-span-2"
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
          hint={isDemo ? "Opciono za DEMO varijantu." : "Kada je izvor poslednji put proveren?"}
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        <SubmitButton pendingLabel="Čuvanje…">
          {mode === "create" ? "Dodaj varijantu" : "Sačuvaj varijantu"}
        </SubmitButton>
      </div>
    </form>
  );
}
