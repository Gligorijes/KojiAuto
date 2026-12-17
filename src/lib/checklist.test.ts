import { describe, expect, it } from "vitest";
import { buildBuyerChecklist } from "./checklist";
import type { IssueSnapshot, VariantSnapshot } from "./ranking";

const issue: IssueSnapshot = {
  id: "issue-1",
  variantId: null,
  title: "Zaptivanje hladnjaka EGR ventila",
  description: "Curenje rashladne tečnosti oko hladnjaka.",
  severity: "medium",
  estimatedRepairCostEur: 220,
  sourceUrl: "https://example.invalid/demo/koji-auto/golf7/problemi/egr",
  isDemo: true,
  mileageRange: "150.000–220.000 km",
};

const variant = {
  engine: "1.6 TDI",
  fuel: "diesel",
  issues: [issue],
  equipment: "Klima uređaj; Tempomat",
} as unknown as VariantSnapshot;

const car = {
  make: "Volkswagen",
  model: "Golf",
  generation: "VII (Mk7)",
  productionFrom: 2012,
  productionTo: 2020,
};

describe("checklista za pregled polovnjaka", () => {
  it("gradi sekcije i uključuje poznate kvarove, kilometražu i opremu", () => {
    const sections = buildBuyerChecklist(car, variant);
    expect(sections.map((section) => section.title)).toEqual([
      "Dokumentacija i istorija",
      "Mehanika i poznati kvarovi",
      "Probna vožnja",
      "Oprema koju treba proveriti",
      "Pitanja za prodavca (Volkswagen Golf 1.6 TDI, 2012–2020.)",
    ]);

    const mechanics = sections.find((section) => section.title === "Mehanika i poznati kvarovi");
    expect(mechanics?.items.some((item) => item.includes("EGR ventila"))).toBe(true);
    expect(mechanics?.items.some((item) => item.includes("150.000–220.000 km"))).toBe(true);

    const equipment = sections.find((section) => section.title === "Oprema koju treba proveriti");
    expect(equipment?.items).toHaveLength(2);
    expect(equipment?.items[0]).toContain("Klima uređaj");

    const questions = sections[sections.length - 1];
    expect(questions?.items.some((item) => item.includes("EGR ventila"))).toBe(true);
  });

  it("radi i kada nema poznatih kvarova i opreme", () => {
    const sections = buildBuyerChecklist(car, {
      engine: "1.0",
      fuel: "petrol",
      issues: [],
      equipment: "",
    } as unknown as VariantSnapshot);
    expect(sections).toHaveLength(5);
    const equipment = sections.find((section) => section.title === "Oprema koju treba proveriti");
    expect(equipment?.items[0]).toContain("nije naveo");
  });
});
