import { describe, expect, it } from "vitest";
import {
  buildVariantFromCorrection,
  correctionFieldsForVariant,
  currentCorrectionValue,
  type VariantForCorrection,
} from "./spec-corrections";

const variant: VariantForCorrection = {
  engine: "1.6 TDI",
  fuel: "diesel",
  hp: 115,
  gearbox: "manual",
  body: "hatchback",
  weightKg: 1300,
  zeroTo100Sec: 10.5,
  consumptionL100km: 4.1,
  safetyRating: 5,
  equipment: "Klima uređaj; Tempomat",
  isDemo: true,
  sourceUrl: "https://example.invalid/demo/koji-auto/test",
};

describe("predlozi ispravki specifikacija", () => {
  it("vraća trenutne vrednosti i listu polja sa uputstvima", () => {
    expect(currentCorrectionValue(variant, "engine")).toBe("1.6 TDI");
    expect(currentCorrectionValue(variant, "hp")).toBe("115");
    expect(currentCorrectionValue(variant, "equipment")).toBe("Klima uređaj; Tempomat");
    const fields = correctionFieldsForVariant(variant);
    expect(fields).toHaveLength(7);
    expect(fields.find((field) => field.field === "zeroTo100Sec")?.currentValue).toBe("10.5");
    expect(fields.every((field) => field.label.length > 2 && field.hint.length > 5)).toBe(true);
  });

  it("valide predloženu vrednost kroz punu šemu varijante", () => {
    const hp = buildVariantFromCorrection(variant, "hp", " 150 ");
    expect(hp.success).toBe(true);
    if (hp.success) expect(hp.data.hp).toBe(150);

    const consumption = buildVariantFromCorrection(variant, "consumptionL100km", "4,3");
    expect(consumption.success).toBe(true);
    if (consumption.success) expect(consumption.data.consumptionL100km).toBeCloseTo(4.3, 6);

    const equipment = buildVariantFromCorrection(variant, "equipment", "Klima; Navigacija");
    expect(equipment.success).toBe(true);
    if (equipment.success) expect(equipment.data.equipment).toBe("Klima; Navigacija");
  });

  it("odbija neispravne predloge (tekst umesto broja, izvan opsega, prazno)", () => {
    expect(buildVariantFromCorrection(variant, "hp", "mnogo").success).toBe(false);
    expect(buildVariantFromCorrection(variant, "hp", "5000").success).toBe(false);
    expect(buildVariantFromCorrection(variant, "safetyRating", "9").success).toBe(false);
    expect(buildVariantFromCorrection(variant, "weightKg", "").success).toBe(false);
    expect(buildVariantFromCorrection(variant, "equipment", "   ").success).toBe(false);
  });
});
