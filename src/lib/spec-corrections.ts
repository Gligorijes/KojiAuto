import {
  CORRECTION_FIELDS,
  type CorrectionField,
  type Fuel,
  type Body,
  type Gearbox,
} from "./domain";
import { correctionFieldLabels } from "./labels";
import { variantInputSchema, type VariantInput } from "./validation";

export type VariantForCorrection = {
  engine: string;
  fuel: string;
  hp: number;
  gearbox: string;
  body: string;
  weightKg: number;
  zeroTo100Sec: number;
  consumptionL100km: number;
  safetyRating: number;
  equipment: string;
  isDemo: boolean;
  sourceUrl: string | null;
};

const FIELD_HINTS: Partial<Record<CorrectionField, string>> = {
  engine: "Naziv motora kakav stoji u katalogu, npr. „1.6 TDI“.",
  hp: "Ceo broj u konjskim snagama (ks).",
  weightKg: "Ceo broj u kilogramima.",
  zeroTo100Sec: "Broj u sekundama, npr. 10.5 ili 10,5.",
  consumptionL100km: "Broj u l/100 km (za električne kWh/100 km), npr. 4.2.",
  safetyRating: "Ceo broj od 0 do 5 (Euro NCAP zvezdice; 0 = nije ocenjeno).",
  equipment: "Stavke razdvojite tačkom i zapetom (;), npr. „Klima uređaj; Tempomat“.",
};

export function currentCorrectionValue(
  variant: VariantForCorrection,
  field: CorrectionField,
): string {
  switch (field) {
    case "engine":
      return variant.engine;
    case "equipment":
      return variant.equipment;
    case "hp":
      return String(variant.hp);
    case "weightKg":
      return String(variant.weightKg);
    case "zeroTo100Sec":
      return String(variant.zeroTo100Sec);
    case "consumptionL100km":
      return String(variant.consumptionL100km);
    case "safetyRating":
      return String(variant.safetyRating);
  }
}

export function correctionFieldsForVariant(variant: VariantForCorrection): Array<{
  field: CorrectionField;
  label: string;
  currentValue: string;
  hint: string;
}> {
  return CORRECTION_FIELDS.map((field) => ({
    field,
    label: correctionFieldLabels[field],
    currentValue: currentCorrectionValue(variant, field),
    hint: FIELD_HINTS[field] ?? "",
  }));
}

/** Validates the proposed value by merging it into the variant and running the full variant schema. */
export function buildVariantFromCorrection(
  variant: VariantForCorrection,
  field: CorrectionField,
  proposedValue: string,
): { success: true; data: VariantInput } | { success: false; error: string } {
  const payload: Record<string, unknown> = {
    engine: variant.engine,
    fuel: variant.fuel,
    hp: variant.hp,
    gearbox: variant.gearbox,
    body: variant.body,
    weightKg: variant.weightKg,
    zeroTo100Sec: variant.zeroTo100Sec,
    consumptionL100km: variant.consumptionL100km,
    safetyRating: variant.safetyRating,
    equipment: variant.equipment,
    isDemo: variant.isDemo,
    ...(variant.sourceUrl ? { sourceUrl: variant.sourceUrl } : {}),
  };

  const raw = proposedValue.trim();
  if (field === "engine" || field === "equipment") {
    payload[field] = raw;
  } else {
    const numeric = Number(raw.replace(",", "."));
    if (raw === "" || !Number.isFinite(numeric)) {
      return { success: false, error: `${correctionFieldLabels[field]} mora biti broj.` };
    }
    payload[field] = numeric;
  }

  const parsed = variantInputSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Predložena vrednost nije ispravna.",
    };
  }
  return { success: true, data: parsed.data };
}

export type { Fuel, Body, Gearbox };
