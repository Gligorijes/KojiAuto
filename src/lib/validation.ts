import { z } from "zod";
import {
  ADMIN_ROLES,
  BODIES,
  CORRECTION_FIELDS,
  FUELS,
  GEARBOXES,
  REVIEW_REPORT_REASONS,
  SEVERITIES,
} from "./domain";

/**
 * Zod schemas for all user/admin inputs. Shared by the seed script now and by
 * forms, server actions and CSV import in later phases.
 *
 * Rule enforced here: any record that is not marked as DEMO must carry a source URL.
 */

const MAX_YEAR = new Date().getFullYear() + 1;
const MAX_PRICE_EUR = 10_000_000;

const sourceUrlField = z.url("Unesite ispravan URL izvora (npr. https://...).");
const optionalSourceUrlField = sourceUrlField.optional();

export const carModelInputSchema = z
  .object({
    make: z
      .string()
      .trim()
      .min(1, "Marka je obavezna.")
      .max(60, "Marka može imati najviše 60 znakova."),
    model: z
      .string()
      .trim()
      .min(1, "Model je obavezan.")
      .max(80, "Model može imati najviše 80 znakova."),
    generation: z
      .string()
      .trim()
      .min(1, "Generacija je obavezna.")
      .max(80, "Generacija može imati najviše 80 znakova."),
    productionFrom: z
      .number("Početna godina mora biti broj.")
      .int("Početna godina mora biti ceo broj.")
      .min(1950, "Početna godina je previše mala.")
      .max(MAX_YEAR, "Početna godina je izvan dozvoljenog opsega."),
    productionTo: z
      .number("Završna godina mora biti broj.")
      .int("Završna godina mora biti ceo broj.")
      .min(1950, "Završna godina je previše mala.")
      .max(MAX_YEAR, "Završna godina je izvan dozvoljenog opsega."),
    isDemo: z.boolean("Polje isDemo mora biti tačno ili netačno.").default(false),
    sourceUrl: optionalSourceUrlField,
    sourceCheckedAt: z.coerce
      .date("Datum provere izvora mora biti ispravan datum.")
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.productionTo < value.productionFrom) {
      ctx.addIssue({
        code: "custom",
        path: ["productionTo"],
        message: "Kraj proizvodnje ne može biti pre početka.",
      });
    }
    if (!value.isDemo && !value.sourceUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceUrl"],
        message: "Stvarni podaci moraju imati URL izvora.",
      });
    }
  });

export const variantInputSchema = z
  .object({
    engine: z
      .string()
      .trim()
      .min(1, "Naziv motora je obavezan.")
      .max(80, "Naziv motora može imati najviše 80 znakova."),
    fuel: z.enum(FUELS, "Izaberite dozvoljeno gorivo."),
    hp: z
      .number("Snaga mora biti broj.")
      .int("Snaga mora biti ceo broj.")
      .min(30, "Snaga je previše mala.")
      .max(2000, "Snaga je previše velika."),
    gearbox: z.enum(GEARBOXES, "Izaberite dozvoljeni menjač."),
    body: z.enum(BODIES, "Izaberite dozvoljeni tip karoserije."),
    weightKg: z
      .number("Masa mora biti broj.")
      .int("Masa mora biti ceo broj.")
      .min(500, "Masa je previše mala.")
      .max(5000, "Masa je previše velika."),
    zeroTo100Sec: z
      .number("Vreme do 100 km/h mora biti broj.")
      .min(2, "Vreme do 100 km/h je previše malo.")
      .max(40, "Vreme do 100 km/h je previše veliko."),
    consumptionL100km: z
      .number("Potrošnja mora biti broj.")
      .min(0, "Potrošnja ne može biti negativna.")
      .max(40, "Potrošnja je izvan dozvoljenog opsega."),
    safetyRating: z
      .number("Ocena bezbednosti mora biti broj.")
      .int("Ocena bezbednosti mora biti ceo broj.")
      .min(0, "Ocena bezbednosti može biti od 0 do 5.")
      .max(5, "Ocena bezbednosti može biti od 0 do 5."),
    equipment: z
      .string()
      .trim()
      .min(1, "Unesite bar jedan deo opreme.")
      .max(2000, "Spisak opreme može imati najviše 2000 znakova."),
    isDemo: z.boolean("Polje isDemo mora biti tačno ili netačno.").default(false),
    sourceUrl: optionalSourceUrlField,
    sourceCheckedAt: z.coerce
      .date("Datum provere izvora mora biti ispravan datum.")
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.isDemo && !value.sourceUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceUrl"],
        message: "Stvarni podaci moraju imati URL izvora.",
      });
    }
  });

export const knownIssueInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Naslov kvara je obavezan.")
    .max(120, "Naslov kvara može imati najviše 120 znakova."),
  description: z
    .string()
    .trim()
    .min(1, "Opis kvara je obavezan.")
    .max(1500, "Opis kvara može imati najviše 1500 znakova."),
  severity: z.enum(SEVERITIES, "Izaberite dozvoljenu ozbiljnost kvara."),
  estimatedRepairCostEur: z
    .number("Procenjeni trošak mora biti broj.")
    .int("Procenjeni trošak mora biti ceo broj u evrima.")
    .min(0, "Trošak ne može biti negativan.")
    .max(100_000, "Trošak je previše velik."),
  mileageRange: z
    .string()
    .trim()
    .max(120, "Opis kilometraže može imati najviše 120 znakova.")
    .optional(),
  sourceUrl: sourceUrlField,
  sourceCheckedAt: z.coerce
    .date("Datum provere izvora mora biti ispravan datum.")
    .optional(),
  isDemo: z.boolean("Polje isDemo mora biti tačno ili netačno.").default(false),
});

const ratingField = (label: string) =>
  z
    .number(`Ocena za „${label}“ mora biti broj.`)
    .int(`Ocena za „${label}“ mora biti ceo broj.`)
    .min(1, `Ocena za „${label}“ mora biti od 1 do 5.`)
    .max(5, `Ocena za „${label}“ mora biti od 1 do 5.`);

export const reviewInputSchema = z.object({
  author: z
    .string()
    .trim()
    .min(2, "Ime može imati najmanje 2 znaka.")
    .max(60, "Ime može imati najviše 60 znakova."),
  reliability: ratingField("Pouzdanost"),
  runningCosts: ratingField("Troškovi održavanja"),
  comfort: ratingField("Komfor"),
  performance: ratingField("Performanse"),
  partsAvailability: ratingField("Dostupnost delova"),
  text: z
    .string()
    .trim()
    .min(20, "Osvrt mora imati najmanje 20 znakova.")
    .max(2000, "Osvrt može imati najviše 2000 znakova."),
  mileage: z
    .number("Kilometraža mora biti broj.")
    .int("Kilometraža mora biti ceo broj.")
    .min(0, "Kilometraža ne može biti negativna.")
    .max(2_000_000, "Kilometraža je previše velika."),
  monthsOwned: z
    .number("Broj meseci mora biti broj.")
    .int("Broj meseci mora biti ceo broj.")
    .min(1, "Broj meseci mora biti bar 1.")
    .max(1200, "Broj meseci je previše velik."),
  approved: z.boolean("Polje approved mora biti tačno ili netačno.").default(false),
  isDemo: z.boolean("Polje isDemo mora biti tačno ili netačno.").default(false),
});

const priceAmountField = (label: string) =>
  z
    .number(`${label} mora biti broj.`)
    .int(`${label} mora biti ceo broj u evrima.`)
    .min(0, `${label} ne može biti negativna.`)
    .max(MAX_PRICE_EUR, `${label} je previše velika.`);

export const priceInputSchema = z
  .object({
    modelYear: z
      .number("Godište mora biti broj.")
      .int("Godište mora biti ceo broj.")
      .min(1950, "Godište je previše malo.")
      .max(MAX_YEAR, "Godište je izvan dozvoljenog opsega."),
    minEur: priceAmountField("Minimalna cena"),
    medianEur: priceAmountField("Medijana cene"),
    maxEur: priceAmountField("Maksimalna cena"),
    adsCount: z
      .number("Broj oglasa mora biti broj.")
      .int("Broj oglasa mora biti ceo broj.")
      .min(0, "Broj oglasa ne može biti negativan.")
      .max(1_000_000, "Broj oglasa je previše velik."),
    source: z
      .string()
      .trim()
      .min(1, "Izvor cene je obavezan.")
      .max(120, "Izvor cene može imati najviše 120 znakova."),
    sourceUrl: optionalSourceUrlField,
    date: z.coerce.date("Datum cene mora biti ispravan datum."),
    region: z.string().trim().max(80, "Naziv regiona može imati najviše 80 znakova.").optional(),
    isDemo: z.boolean("Polje isDemo mora biti tačno ili netačno.").default(false),
  })
  .superRefine((value, ctx) => {
    if (value.minEur > value.medianEur) {
      ctx.addIssue({
        code: "custom",
        path: ["minEur"],
        message: "Minimalna cena ne može biti veća od medijane.",
      });
    }
    if (value.medianEur > value.maxEur) {
      ctx.addIssue({
        code: "custom",
        path: ["maxEur"],
        message: "Maksimalna cena ne može biti manja od medijane.",
      });
    }
    if (!value.isDemo && !value.sourceUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceUrl"],
        message: "Stvarni podaci moraju imati URL izvora.",
      });
    }
  });

const optionalTrimmed = z
  .string()
  .trim()
  .max(600, "Polje može imati najviše 600 znakova.")
  .optional();

export const reviewExtraSchema = z.object({
  email: z.email("Unesite ispravan email.").optional(),
  repairDescription: optionalTrimmed,
  repairCostEur: z
    .number("Trošak popravke mora biti broj.")
    .int("Trošak popravke mora biti ceo broj u evrima.")
    .min(0, "Trošak popravke ne može biti negativan.")
    .max(100_000, "Trošak popravke je previše velik.")
    .optional(),
});

export const reviewReportSchema = z.object({
  reason: z.enum(REVIEW_REPORT_REASONS, "Izaberite razlog prijave."),
  note: z.string().trim().max(500, "Napomena može imati najviše 500 znakova.").optional(),
});

export const specCorrectionInputSchema = z.object({
  field: z.enum(CORRECTION_FIELDS, "Izaberite polje koje predlažete."),
  proposedValue: z
    .string()
    .trim()
    .min(1, "Predložena vrednost je obavezna.")
    .max(2000, "Predložena vrednost može imati najviše 2000 znakova."),
  sourceUrl: sourceUrlField,
  note: z.string().trim().max(500, "Napomena može imati najviše 500 znakova.").optional(),
  email: z.email("Unesite ispravan email.").optional(),
});

export const adminUserCreateSchema = z.object({
  email: z.email("Unesite ispravan email."),
  name: z
    .string()
    .trim()
    .min(2, "Ime može imati najmanje 2 znaka.")
    .max(60, "Ime može imati najviše 60 znakova."),
  role: z.enum(ADMIN_ROLES, "Izaberite dozvoljenu rolu."),
  password: z
    .string()
    .min(8, "Lozinka mora imati najmanje 8 znakova.")
    .max(200, "Lozinka može imati najviše 200 znakova."),
});

export const adminPasswordSchema = z
  .string()
  .min(8, "Lozinka mora imati najmanje 8 znakova.")
  .max(200, "Lozinka može imati najviše 200 znakova.");

export const savedSearchEmailSchema = z.email("Unesite ispravan email.");

export type CarModelInput = z.infer<typeof carModelInputSchema>;
export type VariantInput = z.infer<typeof variantInputSchema>;
export type KnownIssueInput = z.infer<typeof knownIssueInputSchema>;
export type ReviewInput = z.infer<typeof reviewInputSchema>;
export type PriceInput = z.infer<typeof priceInputSchema>;
export type SpecCorrectionInput = z.infer<typeof specCorrectionInputSchema>;
export type AdminUserCreateInput = z.infer<typeof adminUserCreateSchema>;
