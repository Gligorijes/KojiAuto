import { describe, expect, it } from "vitest";
import { parsePriceCsv, PRICE_CSV_COLUMNS, type PriceCsvVariant } from "./price-csv";

const NOW = new Date("2026-12-17T12:00:00.000Z");

const variants = new Map<string, PriceCsvVariant>([
  ["v1", { id: "v1", productionFrom: 2012, productionTo: 2020 }],
  ["v2", { id: "v2", productionFrom: 2015, productionTo: 2019 }],
]);

const HEADER = PRICE_CSV_COLUMNS.join(",");

function csv(...rows: string[]): string {
  return [HEADER, ...rows].join("\n");
}

describe("CSV uvoz cena", () => {
  it("prihvata ispravan CSV i vraća redove kao stvarne podatke (isDemo false)", () => {
    const result = parsePriceCsv(
      csv(
        "v1,2018,10000,11500,13000,12,Ručni unos,https://example.com/cene/1,2026-12-10",
        "v2,2017,14000,15500,17200,7,CSV uvoz,https://example.com/cene/2,2026-12-01",
      ),
      variants,
      NOW,
    );

    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toMatchObject({
      variantId: "v1",
      modelYear: 2018,
      minEur: 10000,
      medianEur: 11500,
      maxEur: 13000,
      adsCount: 12,
      source: "Ručni unos",
      sourceUrl: "https://example.com/cene/1",
      isDemo: false,
    });
    expect(result.rows[0]?.date.getFullYear()).toBe(2026);
  });

  it("radi sa tačka-zarez razdvajačem i velikim slovima u zaglavlju", () => {
    const text = [
      "VARIANTID;MODELYEAR;MINEUR;MEDIANEUR;MAXEUR;ADSCOUNT;SOURCE;SOURCEURL;DATE",
      "v1;2016;9000;10000;11200;5;Ručni unos;https://example.com/1;2026-12-15",
    ].join("\n");
    const result = parsePriceCsv(text, variants, NOW);
    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.medianEur).toBe(10000);
  });

  it("prijavljuje sve greške i tada ne vraća nijedan red (all-or-nothing)", () => {
    const result = parsePriceCsv(
      csv(
        // validan red
        "v1,2018,10000,11500,13000,12,Ručni unos,https://example.com/ok,2026-12-10",
        // nepoznata varijanta
        "nepostoji,2018,10000,11500,13000,12,Ručni unos,https://example.com/x,2026-12-10",
        // godište van proizvodnje
        "v2,2014,10000,11500,13000,12,Ručni unos,https://example.com/x,2026-12-10",
        // nedostaje sourceUrl
        "v1,2017,10000,11500,13000,12,Ručni unos,,2026-12-10",
        // min > medijana
        "v1,2017,12000,11500,13000,12,Ručni unos,https://example.com/x,2026-12-10",
        // budući datum
        "v1,2017,10000,11500,13000,12,Ručni unos,https://example.com/x,2027-01-10",
      ),
      variants,
      NOW,
    );

    expect(result.rows).toEqual([]);
    expect(result.errors.some((error) => error.includes("Nepoznata varijanta"))).toBe(true);
    expect(result.errors.some((error) => error.includes("izvan proizvodnje"))).toBe(true);
    expect(result.errors.some((error) => error.includes("sourceUrl"))).toBe(true);
    expect(result.errors.some((error) => error.includes("Minimalna cena ne može biti veća"))).toBe(
      true,
    );
    expect(result.errors.some((error) => error.includes("budućnosti"))).toBe(true);
  });

  it("odbija CSV bez obaveznih kolona, prazan CSV i red sa pogrešnim brojem kolona", () => {
    const missing = parsePriceCsv("variantId,modelYear\nv1,2018", variants, NOW);
    expect(missing.rows).toEqual([]);
    expect(missing.errors[0]).toContain("Nedostaju obavezne kolone");

    const empty = parsePriceCsv(HEADER, variants, NOW);
    expect(empty.rows).toEqual([]);
    expect(empty.errors[0]).toContain("nema nijedan red");

    const wrongColumns = parsePriceCsv(csv("v1,2018,10000"), variants, NOW);
    expect(wrongColumns.rows).toEqual([]);
    expect(wrongColumns.errors[0]).toContain("kolona");
  });

  it("prijavljuje samo jednu grešku za prazan sourceUrl", () => {
    const result = parsePriceCsv(
      csv("v1,2018,10000,11500,13000,12,Ručni unos,,2026-12-10"),
      variants,
      NOW,
    );
    expect(result.rows).toEqual([]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("sourceUrl");
  });

  it("podržava eksplicitno mapiranje kolona i opcioni region", () => {
    const custom = [
      "sifra,god,min,med,max,oglasi,izvor,url,datum,grad",
      'v1,2018,10000,11500,13000,12,"Ručni unos",https://example.com/x,2026-12-10,"Novi Sad"',
    ].join("\n");
    const mapping = {
      variantId: "sifra",
      modelYear: "god",
      minEur: "min",
      medianEur: "med",
      maxEur: "max",
      adsCount: "oglasi",
      source: "izvor",
      sourceUrl: "url",
      date: "datum",
      region: "grad",
    };
    const result = parsePriceCsv(custom, variants, NOW, mapping);
    expect(result.errors).toEqual([]);
    expect(result.rows[0]).toMatchObject({
      variantId: "v1",
      modelYear: 2018,
      source: "Ručni unos",
      region: "Novi Sad",
    });

    const incomplete = parsePriceCsv(custom, variants, NOW, { ...mapping, date: "" });
    expect(incomplete.rows).toEqual([]);
    expect(incomplete.errors.some((error) => error.includes("nije mapirana"))).toBe(true);

    const wrongSource = parsePriceCsv(custom, variants, NOW, { ...mapping, date: "nepostojeca" });
    expect(wrongSource.errors.some((error) => error.includes("ne postoji u zaglavlju"))).toBe(true);
  });

  it("zahteva ispravan broj i datum i podržava navodnike u izvoru", () => {
    const quoted = parsePriceCsv(
      csv('v1,2018,10000,11500,13000,12,"Ručni unos, ""novo""",https://example.com/x,2026-12-10'),
      variants,
      NOW,
    );
    expect(quoted.errors).toEqual([]);
    expect(quoted.rows[0]?.source).toBe('Ručni unos, "novo"');

    const badNumber = parsePriceCsv(
      csv("v1,2018,10000,11500,13000,12,Ručni unos,https://example.com/x,2026-12-10,extra"),
      variants,
      NOW,
    );
    expect(badNumber.rows).toEqual([]);
    expect(badNumber.errors[0]).toContain("kolona");
  });
});
