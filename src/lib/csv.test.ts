import { describe, expect, it } from "vitest";
import { detectCsvDelimiter, parseCsv } from "./csv";

describe("CSV parser", () => {
  it("parsira CSV sa zapetom i zaglavljem", () => {
    expect(parseCsv("variantId,modelYear,minEur\nv1,2018,10000\nv1,2019,12000\n")).toEqual([
      ["variantId", "modelYear", "minEur"],
      ["v1", "2018", "10000"],
      ["v1", "2019", "12000"],
    ]);
  });

  it("automatski prepoznaje tačka-zarez kao razdvajač", () => {
    const text = "variantId;modelYear;source\nv1;2018;Ručni unos\n";
    expect(detectCsvDelimiter(text)).toBe(";");
    expect(parseCsv(text)).toEqual([
      ["variantId", "modelYear", "source"],
      ["v1", "2018", "Ručni unos"],
    ]);
  });

  it("podržava navodnike, escaped navodnike, CRLF i BOM", () => {
    const text = '\uFEFFvariantId,source,sourceUrl\r\nv1,"Ručni unos, ","https://example.com/a?x=1,2"\r\nv1,"Oznaka ""A""",https://example.com/b\r\n';
    const rows = parseCsv(text);
    expect(rows).toEqual([
      ["variantId", "source", "sourceUrl"],
      ["v1", "Ručni unos, ", "https://example.com/a?x=1,2"],
      ["v1", 'Oznaka "A"', "https://example.com/b"],
    ]);
  });

  it("ignoriše prazne redove i vraća prazan niz za prazan fajl", () => {
    expect(parseCsv("")).toEqual([]);
    expect(parseCsv("   \n  ")).toEqual([]);
    expect(parseCsv("a,b\n\n1,2\n\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("baca grešku kada nedostaje završni navodnik", () => {
    expect(() => parseCsv('a,b\n"otvoreno,1\n')).toThrow(/navodnik/);
  });
});
