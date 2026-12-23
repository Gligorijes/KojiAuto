import { describe, expect, it } from "vitest";
import { hasActiveHardFilters, parseSearchFilters, parseStyle, parseYear } from "./search-filters";

describe("parsiranje filtera iz URL-a", () => {
  it("bez parametara vraća podrazumevani stil i nijedan tvrdi filter", () => {
    const filters = parseSearchFilters({});
    expect(filters).toEqual({ style: "best_buy" });
    expect(hasActiveHardFilters(filters)).toBe(false);
  });

  it("ispravno mapira sve parametre pretrage", () => {
    const filters = parseSearchFilters({
      budzet: "12000",
      maxks: "150",
      gorivo: "diesel",
      menjac: "manual",
      karoserija: "hatchback",
      od: "2015",
      stil: "sporty",
    });

    expect(filters).toEqual({
      maxBudget: 12000,
      maxHp: 150,
      fuel: "diesel",
      gearbox: "manual",
      body: "hatchback",
      minYear: 2015,
      style: "sporty",
    });
    expect(hasActiveHardFilters(filters)).toBe(true);
  });

  it("ignoriše neispravne pojedinačne parametre umesto da obori pretragu", () => {
    const filters = parseSearchFilters({
      budzet: "nije-broj",
      maxks: "999999",
      gorivo: "benzin",
      menjac: "robot",
      karoserija: "kombi",
      od: "1800",
      stil: "nepoznat",
    });

    expect(filters).toEqual({ style: "best_buy" });
  });

  it("prazne vrednosti tretira kao da filter nije izabran", () => {
    const filters = parseSearchFilters({
      budzet: "",
      maxks: "  ",
      gorivo: "",
      menjac: "",
      karoserija: "",
      od: "",
      stil: "",
    });
    expect(filters).toEqual({ style: "best_buy" });
  });

  it("za ponovljeni parametar koristi prvu vrednost", () => {
    const filters = parseSearchFilters({
      budzet: ["11000", "20000"],
      stil: ["family", "sporty"],
    });
    expect(filters.maxBudget).toBe(11000);
    expect(filters.style).toBe("family");
  });

  it("parsira gornju granicu godišta (dogodine) i ignoriše neispravne vrednosti", () => {
    expect(parseSearchFilters({ od: "2000", dogodine: "2010" })).toEqual({
      minYear: 2000,
      maxYear: 2010,
      style: "best_buy",
    });
    expect(hasActiveHardFilters(parseSearchFilters({ dogodine: "2010" }))).toBe(true);
    expect(parseSearchFilters({ dogodine: "1800" }).maxYear).toBeUndefined();
    expect(parseSearchFilters({ dogodine: "nepoznato" }).maxYear).toBeUndefined();
    expect(parseSearchFilters({ dogodine: "" }).maxYear).toBeUndefined();
  });

  it("parseStyle i parseYear bezbedno vraćaju podrazumevane vrednosti", () => {
    expect(parseStyle("economical")).toBe("economical");
    expect(parseStyle("xxx")).toBe("best_buy");
    expect(parseStyle(null)).toBe("best_buy");

    expect(parseYear("2017")).toBe(2017);
    expect(parseYear("17")).toBeUndefined();
    expect(parseYear("abcd")).toBeUndefined();
    expect(parseYear(null)).toBeUndefined();
  });
});
