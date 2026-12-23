import { classicDemoCars } from "./demo-data-classic";
import {
  carModelInputSchema,
  knownIssueInputSchema,
  priceInputSchema,
  reviewInputSchema,
  variantInputSchema,
  type CarModelInput,
  type KnownIssueInput,
  type PriceInput,
  type ReviewInput,
  type VariantInput,
} from "../src/lib/validation";

/**
 * ALL DATA IN THIS FILE IS FICTIONAL DEMO DATA.
 *
 * The cars are real model names, but every specification, price, known issue and
 * owner review below is invented for development. Nothing here may be presented
 * as a real fact. Every generated row gets isDemo: true and a reserved
 * example.invalid URL so it is impossible to mistake for a real source.
 */

const DEMO_BASE_URL = "https://example.invalid/demo/koji-auto";
const DEMO_PRICE_SOURCE = "DEMO — ručni unos";

function demoUrl(path: string): string {
  return `${DEMO_BASE_URL}/${path}`;
}

export type DemoPriceSeed = {
  modelYear: number;
  medianEur: number;
  adsCount: number;
  /** Defaults to a fresh snapshot (2-8 days old). Values over 30 demo outdated prices. */
  ageInDays?: number;
};

export type DemoReviewProfile = {
  /** Number of approved DEMO reviews. */
  count: number;
  /** Extra DEMO reviews that stay unapproved for the later admin moderation phase. */
  pendingCount?: number;
  /** Target ratings (1-5) around which individual reviews vary by +/- 1. */
  ratings: {
    reliability: number;
    runningCosts: number;
    comfort: number;
    performance: number;
    partsAvailability: number;
  };
  pros: string[];
  cons: string[];
  summaries: string[];
  mileageBase: number;
};

export type DemoVariantSeed = Omit<VariantInput, "isDemo" | "sourceUrl"> & {
  key: string;
  prices: DemoPriceSeed[];
  reviews?: DemoReviewProfile;
};

export type DemoIssueSeed = Omit<KnownIssueInput, "isDemo" | "sourceUrl"> & {
  key: string;
  /** When omitted, the issue applies to the whole generation. */
  variantKey?: string;
};

export type DemoCarSeed = Omit<CarModelInput, "isDemo" | "sourceUrl"> & {
  key: string;
  variants: DemoVariantSeed[];
  issues: DemoIssueSeed[];
};

export const demoCars: DemoCarSeed[] = [
  {
    key: "golf7",
    make: "Volkswagen",
    model: "Golf",
    generation: "VII (Mk7)",
    productionFrom: 2012,
    productionTo: 2020,
    variants: [
      {
        key: "1-6-tdi",
        engine: "1.6 TDI",
        fuel: "diesel",
        hp: 115,
        gearbox: "manual",
        body: "hatchback",
        weightKg: 1300,
        zeroTo100Sec: 10.5,
        consumptionL100km: 4.1,
        safetyRating: 5,
        equipment:
          "Klima uređaj; Tempomat; Parking senzori pozadi; Multimedija sa ekranom; Automatska ručna kočnica; LED dnevna svetla",
        prices: [
          { modelYear: 2014, medianEur: 9300, adsCount: 26, ageInDays: 48 },
          { modelYear: 2016, medianEur: 11100, adsCount: 21 },
          { modelYear: 2018, medianEur: 13000, adsCount: 15 },
        ],
        reviews: {
          count: 8,
          pendingCount: 1,
          ratings: { reliability: 4, runningCosts: 4, comfort: 4, performance: 3, partsAvailability: 5 },
          pros: [
            "Motor je štedljiv i na otvorenom putu lako spušta potrošnju ispod pet litara.",
            "Delovi su dostupni u svakoj većoj radionici, pa servis ne predstavlja problem.",
            "Položaj za volanom i preglednost olakšavaju svakodnevnu vožnju kroz grad.",
          ],
          cons: [
            "Menjač je pomalo trom u međuubrzanjima kada je auto pun.",
            "Zadnja klupa je uža nego što spoljašnje dimenzije sugerišu.",
          ],
          summaries: [
            "Za redovno održavanje dobija se veoma predvidljiv automobil.",
            "Posle nekoliko godina zajedno, i dalje ga smatram dobrim izborom za svaki dan.",
            "Nije najudobniji na dužim putovanjima, ali teško da će vas iznenaditi računom.",
          ],
          mileageBase: 165000,
        },
      },
      {
        key: "gti",
        engine: "2.0 TSI GTI",
        fuel: "petrol",
        hp: 230,
        gearbox: "manual",
        body: "hatchback",
        weightKg: 1420,
        zeroTo100Sec: 6.4,
        consumptionL100km: 6.8,
        safetyRating: 5,
        equipment:
          "Dvozonska klima; Sportska sedišta; Navigacija; Parking senzori napred i pozadi; Aluminijumski felni 18 inča; Adaptivno oslanjanje",
        prices: [
          { modelYear: 2014, medianEur: 14800, adsCount: 9 },
          { modelYear: 2016, medianEur: 17200, adsCount: 7 },
          { modelYear: 2017, medianEur: 18500, adsCount: 5 },
        ],
        reviews: {
          count: 4,
          ratings: { reliability: 4, runningCosts: 2, comfort: 4, performance: 5, partsAvailability: 4 },
          pros: [
            "Motor vuče snažno iz svih obrtaja i lako prestiže na otvorenom putu.",
            "Menjač je precizan, a upravljanje daje siguran osećaj u krivinama.",
            "Sportska sedišta dobro drže telo i na dužim relacijama.",
          ],
          cons: [
            "Potrošnja u gradskoj vožnji lako pređe deset litara.",
            "Gume i kočnice se troše brže nego na običnom Golfu.",
          ],
          summaries: [
            "Auto je napravljen za uživanje, ali budžet za gorivo mora biti veći.",
            "Ko traži mirnu porodičnu vožnju verovatno će izabrati nešto drugo.",
          ],
          mileageBase: 140000,
        },
      },
    ],
    issues: [
      {
        key: "egr-hladnjak",
        variantKey: "1-6-tdi",
        title: "Zaptivanje hladnjaka EGR ventila",
        description:
          "Na demo primercima sa 1.6 TDI motorom zabeleženo je curenje rashladne tečnosti oko hladnjaka EGR ventila, najčešće posle 180.000 km.",
        severity: "medium",
        estimatedRepairCostEur: 220,
      },
      {
        key: "lanac-bregaste",
        variantKey: "gti",
        title: "Istezanje lanca bregaste",
        description:
          "Kod 2.0 TSI motora lanac razvoda može početi da zvecka na hladnom startu; pravovremena zamena sprečava skuplju popravku.",
        severity: "high",
        estimatedRepairCostEur: 700,
      },
      {
        key: "zadnji-amortizeri",
        title: "Lupanje zadnjih amortizera",
        description:
          "Oslabljeni zadnji amortizeri česti su na primercima sa preko 150.000 km i osećaju se kao lupanje preko neravnina.",
        severity: "low",
        estimatedRepairCostEur: 160,
      },
    ],
  },
  {
    key: "octavia3",
    make: "Škoda",
    model: "Octavia",
    generation: "III (Mk3)",
    productionFrom: 2012,
    productionTo: 2020,
    variants: [
      {
        key: "1-6-tdi",
        engine: "1.6 TDI",
        fuel: "diesel",
        hp: 115,
        gearbox: "manual",
        body: "hatchback",
        weightKg: 1345,
        zeroTo100Sec: 10.6,
        consumptionL100km: 4.3,
        safetyRating: 5,
        equipment: "Klima uređaj; Tempomat; Parking senzori pozadi; Multimedija sa ekranom; Senzor za kišu",
        prices: [
          { modelYear: 2014, medianEur: 9500, adsCount: 24 },
          { modelYear: 2016, medianEur: 11200, adsCount: 19 },
          { modelYear: 2018, medianEur: 13100, adsCount: 13 },
        ],
        reviews: {
          count: 7,
          ratings: { reliability: 4, runningCosts: 4, comfort: 4, performance: 3, partsAvailability: 5 },
          pros: [
            "Gepek je ogroman i lako prima putovanje za celu porodicu.",
            "Potrošnja na otvorenom putu je veoma niska zahvaljujući dugom menjaču.",
            "Delovi su jeftini i dostupni, a serviseri dobro poznaju ovaj motor.",
          ],
          cons: [
            "Zvučna izolacija na autoputu mogla bi biti bolja.",
            "Zadnja klupa nema mnogo mesta za glavu.",
          ],
          summaries: [
            "Za porodicu koja mnogo putuje ovo je veoma praktičan izbor.",
            "Nije uzbudljiv za vožnju, ali obavlja posao bez drame.",
            "Odnos prostora, potrošnje i cene teško da se lako nadmašuje.",
          ],
          mileageBase: 175000,
        },
      },
      {
        key: "2-0-tdi",
        engine: "2.0 TDI",
        fuel: "diesel",
        hp: 150,
        gearbox: "automatic",
        body: "wagon",
        weightKg: 1430,
        zeroTo100Sec: 8.6,
        consumptionL100km: 4.8,
        safetyRating: 5,
        equipment:
          "Dvozonska klima; Tempomat; Navigacija; Parking senzori pozadi; Krovne šine; Grejanje prednjih sedišta",
        prices: [
          { modelYear: 2015, medianEur: 12600, adsCount: 14 },
          { modelYear: 2017, medianEur: 14500, adsCount: 11 },
          { modelYear: 2018, medianEur: 15800, adsCount: 8 },
        ],
        reviews: {
          count: 0,
          pendingCount: 1,
          ratings: { reliability: 4, runningCosts: 3, comfort: 4, performance: 4, partsAvailability: 4 },
          pros: [
            "Menjač lako menja stepene i dobro se snalazi u gradskoj gužvi.",
            "Karavan nudi mnogo prostora za putovanja i svakodnevni transport.",
            "Motor ima dovoljno obrtnog momenta za preticanje sa punim tovarom.",
          ],
          cons: [
            "Servis automatskog menjača zahteva redovnu pažnju i nije jeftin.",
            "Na hladno vreme menjač ume kratko da zatrza pri polasku.",
          ],
          summaries: [
            "Ukupno gledano, udoban i prostran auto za duge relacije.",
            "Ko se odluči za automatik, treba unapred da predvidi troškove održavanja.",
          ],
          mileageBase: 180000,
        },
      },
    ],
    issues: [
      {
        key: "dsg-hladno",
        variantKey: "2-0-tdi",
        title: "Trzaji automatskog menjača na hladno",
        description:
          "Demo primenci sa automatskim menjačem pokazuju kratke trzaje pri polasku na niskim temperaturama, najčešće zbog dotrajalog ulja i mehatronike.",
        severity: "high",
        estimatedRepairCostEur: 1200,
      },
      {
        key: "dpf",
        variantKey: "1-6-tdi",
        title: "Zaprljan DPF filter",
        description:
          "Česte kratke gradske vožnje sprečavaju regeneraciju filtera čestica, pa se pali upozorenje i raste potrošnja.",
        severity: "medium",
        estimatedRepairCostEur: 320,
      },
      {
        key: "zadnje-opruge",
        title: "Oštećene zadnje opruge",
        description:
          "Zadnje opruge umeju da puknu na vozilima koja su često vozila sa punim tovarom po lošim putevima.",
        severity: "low",
        estimatedRepairCostEur: 150,
      },
    ],
  },
  {
    key: "clio4",
    make: "Renault",
    model: "Clio",
    generation: "IV",
    productionFrom: 2012,
    productionTo: 2019,
    variants: [
      {
        key: "1-2-16v",
        engine: "1.2 16V",
        fuel: "petrol",
        hp: 75,
        gearbox: "manual",
        body: "hatchback",
        weightKg: 1075,
        zeroTo100Sec: 13.4,
        consumptionL100km: 5.6,
        safetyRating: 4,
        equipment: "Klima uređaj; Radio sa USB/AUX ulazom; Električni podizači stakala napred; Centralno zaključavanje",
        prices: [
          { modelYear: 2014, medianEur: 5600, adsCount: 30 },
          { modelYear: 2016, medianEur: 6400, adsCount: 22, ageInDays: 61 },
          { modelYear: 2017, medianEur: 7100, adsCount: 17 },
        ],
      },
      {
        key: "1-5-dci",
        engine: "1.5 dCi",
        fuel: "diesel",
        hp: 90,
        gearbox: "manual",
        body: "hatchback",
        weightKg: 1120,
        zeroTo100Sec: 11.7,
        consumptionL100km: 3.8,
        safetyRating: 4,
        equipment: "Klima uređaj; Tempomat; Radio sa Bluetoothom; Parking senzori pozadi; Senzor za kišu",
        prices: [
          { modelYear: 2014, medianEur: 6300, adsCount: 27 },
          { modelYear: 2016, medianEur: 7300, adsCount: 20 },
          { modelYear: 2018, medianEur: 8200, adsCount: 14 },
        ],
        reviews: {
          count: 6,
          pendingCount: 1,
          ratings: { reliability: 4, runningCosts: 5, comfort: 3, performance: 3, partsAvailability: 4 },
          pros: [
            "Potrošnja je izuzetno niska, posebno u gradskoj vožnji.",
            "Lako se parkira i snalaženje u uskim ulicama je bez stresa.",
            "Redovni servis nije skup, a delovi se lako pronalaze.",
          ],
          cons: [
            "Na dužim putovanjima motor postaje bučan pri većim brzinama.",
            "Zadnja klupa je tesna za troje odraslih putnika.",
          ],
          summaries: [
            "Za grad i kratke relacije ovo je veoma ekonomičan automobil.",
            "Nije porodični auto za velika putovanja, ali svoj posao radi odlično.",
            "Većina kvarova svodi se na potrošni materijal koji je lako zameniti.",
          ],
          mileageBase: 155000,
        },
      },
    ],
    issues: [
      {
        key: "zupcasti-kais",
        variantKey: "1-5-dci",
        title: "Prerano trošenje zupčastog kaiša",
        description:
          "Na demo uzorcima zupčasti kaiš se pokazao osetljivim na produžene servisne intervale, pa se preporučuje zamena ranije od propisanog roka.",
        severity: "high",
        estimatedRepairCostEur: 520,
      },
      {
        key: "termostat",
        variantKey: "1-2-16v",
        title: "Curenje antifriza na kućištu termostata",
        description:
          "Plastično kućište termostata vremenom propušta rashladnu tečnost i ostavlja tragove ispod motora.",
        severity: "medium",
        estimatedRepairCostEur: 170,
      },
      {
        key: "kocione-cevi",
        title: "Korozija zadnjih kočionih cevi",
        description:
          "Zadnje kočione cevi su izložene soli i vlazi, pa ih treba pregledati na svakom godišnjem servisu.",
        severity: "medium",
        estimatedRepairCostEur: 190,
      },
    ],
  },
  {
    key: "peugeot308",
    make: "Peugeot",
    model: "308",
    generation: "II (T9)",
    productionFrom: 2013,
    productionTo: 2021,
    variants: [
      {
        key: "1-2-puretech",
        engine: "1.2 PureTech",
        fuel: "petrol",
        hp: 130,
        gearbox: "automatic",
        body: "hatchback",
        weightKg: 1200,
        zeroTo100Sec: 9.6,
        consumptionL100km: 5.1,
        safetyRating: 5,
        equipment:
          "Klima uređaj; Navigacija; Parking senzori pozadi; Senzor za kišu; Tempomat; Elektronska ručna kočnica",
        prices: [
          { modelYear: 2015, medianEur: 8800, adsCount: 16 },
          { modelYear: 2017, medianEur: 10300, adsCount: 12 },
          { modelYear: 2019, medianEur: 11800, adsCount: 9 },
        ],
        reviews: {
          count: 3,
          ratings: { reliability: 3, runningCosts: 4, comfort: 4, performance: 4, partsAvailability: 3 },
          pros: [
            "Mali motor sa turbinom iznenađuje živahnošću u gradu.",
            "Kabina deluje moderno i dobro je izolovana od spoljne buke.",
            "Automatski menjač je gladak u normalnoj vožnji.",
          ],
          cons: [
            "Zupčasti kaiš u ulju zahteva strogo poštovanje servisnih intervala.",
            "Senzor za kišu ponekad previše sporo reaguje.",
          ],
          summaries: [
            "Uz redovno održavanje nudi mnogo opreme za umerenu cenu.",
            "Pre kupovine obavezno proveriti istoriju servisa motora.",
          ],
          mileageBase: 130000,
        },
      },
      {
        key: "1-6-bluehdi",
        engine: "1.6 BlueHDi",
        fuel: "diesel",
        hp: 120,
        gearbox: "manual",
        body: "hatchback",
        weightKg: 1250,
        zeroTo100Sec: 9.9,
        consumptionL100km: 3.9,
        safetyRating: 5,
        equipment: "Klima uređaj; Tempomat; Parking senzori pozadi; Multimedija sa ekranom; Maglenke",
        prices: [
          { modelYear: 2014, medianEur: 8200, adsCount: 18 },
          { modelYear: 2016, medianEur: 9600, adsCount: 14 },
          { modelYear: 2018, medianEur: 11100, adsCount: 10 },
        ],
        reviews: {
          count: 5,
          ratings: { reliability: 3, runningCosts: 4, comfort: 4, performance: 3, partsAvailability: 3 },
          pros: [
            "Potrošnja na otvorenom putu često je ispod četiri litre.",
            "Enterijer je tih i udoban za duže vožnje.",
            "Gepek je solidan za ovu klasu automobila.",
          ],
          cons: [
            "AdBlue sistem ume da pravi probleme ako se auto vozi samo kratke relacije.",
            "Delovi nisu uvek dostupni odmah, ponekad se čeka nekoliko dana.",
          ],
          summaries: [
            "Dobar izbor za vozače koji prelaze velike kilometraže.",
            "Vredi proveriti istoriju održavanja AdBlue sistema pre kupovine.",
          ],
          mileageBase: 160000,
        },
      },
    ],
    issues: [
      {
        key: "kaiš-u-ulju",
        variantKey: "1-2-puretech",
        title: "Pucanje zupčastog kaiša u ulju",
        description:
          "Kaiš koji radi potopljen u ulju može da se raspadne ako se menja prekasno ili ako se sipa pogrešno ulje, a ostaci mogu da začepe kanale za podmazivanje.",
        severity: "high",
        estimatedRepairCostEur: 950,
      },
      {
        key: "adblue",
        variantKey: "1-6-bluehdi",
        title: "Začepljenje AdBlue sistema",
        description:
          "Kristalizacija uree i kvar pumpe česti su kod vozila koja prelaze male kilometraže, što dovodi do ograničenja snage.",
        severity: "medium",
        estimatedRepairCostEur: 360,
      },
      {
        key: "tpms-senzor",
        title: "Lažna uzbuna senzora pritiska u gumama",
        description:
          "Senzori u ventilima umeju da izgube bateriju ili signal, pa sistem prikazuje upozorenje i kada su gume ispravne.",
        severity: "low",
        estimatedRepairCostEur: 90,
      },
    ],
  },
  {
    key: "focus3",
    make: "Ford",
    model: "Focus",
    generation: "III (Mk3)",
    productionFrom: 2011,
    productionTo: 2018,
    variants: [
      {
        key: "1-0-ecoboost",
        engine: "1.0 EcoBoost",
        fuel: "petrol",
        hp: 125,
        gearbox: "manual",
        body: "hatchback",
        weightKg: 1240,
        zeroTo100Sec: 11.0,
        consumptionL100km: 5.2,
        safetyRating: 5,
        equipment: "Klima uređaj; Tempomat; Parking senzori pozadi; Multimedija sa ekranom; Senzor za kišu",
        prices: [
          { modelYear: 2013, medianEur: 7000, adsCount: 23 },
          { modelYear: 2015, medianEur: 8200, adsCount: 17 },
          { modelYear: 2017, medianEur: 9400, adsCount: 12 },
        ],
        reviews: {
          count: 4,
          ratings: { reliability: 3, runningCosts: 4, comfort: 4, performance: 4, partsAvailability: 4 },
          pros: [
            "Upravljanje je precizno i auto deluje sigurno u krivinama.",
            "Mali turbo motor je štedljiv ako se vozi umereno.",
            "Prednja sedišta su udobna, a zvučna izolacija je dobra.",
          ],
          cons: [
            "Motor zna da potroši više ulja između servisa.",
            "Prateća oprema je skromna u osnovnim paketima.",
          ],
          summaries: [
            "Zabavan za vožnju i pristupačan za održavanje.",
            "Obavezno proveriti nivo ulja i servisnu istoriju pre kupovine.",
          ],
          mileageBase: 150000,
        },
      },
      {
        key: "1-5-tdci",
        engine: "1.5 TDCi",
        fuel: "diesel",
        hp: 120,
        gearbox: "manual",
        body: "wagon",
        weightKg: 1350,
        zeroTo100Sec: 10.9,
        consumptionL100km: 4.2,
        safetyRating: 5,
        equipment: "Klima uređaj; Tempomat; Krovne šine; Parking senzori pozadi; Multimedija sa ekranom",
        prices: [
          { modelYear: 2015, medianEur: 8500, adsCount: 15 },
          { modelYear: 2016, medianEur: 9300, adsCount: 12 },
          { modelYear: 2017, medianEur: 10000, adsCount: 9 },
        ],
      },
    ],
    issues: [
      {
        key: "egr-hladnjak",
        variantKey: "1-5-tdci",
        title: "Curenje rashladne tečnosti na EGR hladnjaku",
        description:
          "Na demo primercima sa 1.5 TDCi motorom hladnjak EGR ventila vremenom propušta rashladnu tečnost u usisni sistem.",
        severity: "medium",
        estimatedRepairCostEur: 310,
      },
      {
        key: "poklopac-ventila",
        variantKey: "1-0-ecoboost",
        title: "Curenje ulja na poklopcu ventila",
        description:
          "Zaptivka poklopca ventila stvrdne usled toplote, pa se oko motora pojavljuju manje mrlje od ulja.",
        severity: "low",
        estimatedRepairCostEur: 140,
      },
      {
        key: "zadnji-diskovi",
        title: "Trošenje zadnjih disk kočnica",
        description:
          "Zadnji diskovi i pločice se kod ovog modela često menjaju ranije od prednjih, posebno kod vozila koja se malo voze.",
        severity: "low",
        estimatedRepairCostEur: 170,
      },
    ],
  },
  {
    key: "astra-k",
    make: "Opel",
    model: "Astra",
    generation: "K",
    productionFrom: 2015,
    productionTo: 2021,
    variants: [
      {
        key: "1-4-turbo",
        engine: "1.4 Turbo",
        fuel: "petrol",
        hp: 125,
        gearbox: "manual",
        body: "hatchback",
        weightKg: 1245,
        zeroTo100Sec: 9.9,
        consumptionL100km: 5.5,
        safetyRating: 5,
        equipment: "Klima uređaj; Tempomat; Parking senzori pozadi; Multimedija sa ekranom; Grejanje prednjih sedišta",
        prices: [
          { modelYear: 2016, medianEur: 8600, adsCount: 17 },
          { modelYear: 2018, medianEur: 10000, adsCount: 12 },
          { modelYear: 2019, medianEur: 11000, adsCount: 8 },
        ],
        reviews: {
          count: 2,
          ratings: { reliability: 3, runningCosts: 4, comfort: 4, performance: 4, partsAvailability: 3 },
          pros: [
            "Motor je okretan i auto se lako vozi u gradu i na otvorenom putu.",
            "Prednja sedišta su udobna, a grejanje brzo radi zimi.",
            "Potrošnja je razumna za benzinac sa turbinom.",
          ],
          cons: [
            "Malo je servisera koji dobro poznaju ovaj motor.",
            "Neki delovi se nabavljaju po porudžbini.",
          ],
          summaries: [
            "Solidan auto za svaki dan ako vam je važna udobnost.",
            "Pre kupovine proveriti istoriju servisa i stanje rashladnog sistema.",
          ],
          mileageBase: 125000,
        },
      },
      {
        key: "1-6-cdti",
        engine: "1.6 CDTI",
        fuel: "diesel",
        hp: 136,
        gearbox: "automatic",
        body: "hatchback",
        weightKg: 1340,
        zeroTo100Sec: 9.7,
        consumptionL100km: 4.4,
        safetyRating: 5,
        equipment:
          "Klima uređaj; Tempomat; Navigacija; Parking senzori pozadi; Grejanje prednjih sedišta; Senzor za kišu",
        prices: [
          { modelYear: 2016, medianEur: 9900, adsCount: 13 },
          { modelYear: 2017, medianEur: 10900, adsCount: 10 },
          { modelYear: 2019, medianEur: 12100, adsCount: 7 },
        ],
      },
    ],
    issues: [
      {
        key: "hladnjak-ulja",
        variantKey: "1-6-cdti",
        title: "Curenje ulja na hladnjaku ulja",
        description:
          "Zaptivke hladnjaka ulja vremenom propuštaju, pa se ulje skuplja na donjem delu motora.",
        severity: "medium",
        estimatedRepairCostEur: 250,
      },
      {
        key: "lanac-razvoda",
        variantKey: "1-4-turbo",
        title: "Buka lanca razvoda na hladnom startu",
        description:
          "Istezanje lanca razvoda oglašava se zveckanjem prvih nekoliko sekundi posle hladnog starta.",
        severity: "high",
        estimatedRepairCostEur: 620,
      },
      {
        key: "akumulator",
        title: "Slabo punjenje akumulatora u gradskoj vožnji",
        description:
          "Kratke relacije i mnogo potrošača umeju da isprazne akumulator, pa vredi proveriti napon punjenja.",
        severity: "low",
        estimatedRepairCostEur: 130,
      },
    ],
  },
  {
    key: "yaris3",
    make: "Toyota",
    model: "Yaris",
    generation: "III (XP130)",
    productionFrom: 2011,
    productionTo: 2020,
    variants: [
      {
        key: "1-5-hybrid",
        engine: "1.5 Hybrid",
        fuel: "hybrid",
        hp: 100,
        gearbox: "automatic",
        body: "hatchback",
        weightKg: 1085,
        zeroTo100Sec: 11.8,
        consumptionL100km: 3.9,
        safetyRating: 5,
        equipment:
          "Klima uređaj; Automatski menjač (CVT); Multimedija; Kamera za rikverc; Tempomat; Senzor za kišu",
        prices: [
          { modelYear: 2014, medianEur: 7800, adsCount: 19 },
          { modelYear: 2016, medianEur: 9100, adsCount: 15 },
          { modelYear: 2018, medianEur: 10500, adsCount: 11 },
        ],
        reviews: {
          count: 7,
          ratings: { reliability: 5, runningCosts: 5, comfort: 4, performance: 3, partsAvailability: 4 },
          pros: [
            "U gradskoj vožnji potrošnja je izuzetno niska, često ispod četiri litre.",
            "Hibridni sistem radi glatko i gotovo neprimetno prelazi sa električnog na benzinski pogon.",
            "Auto je veoma pouzdan uz redovno održavanje.",
          ],
          cons: [
            "Na autoputu je bučan i tromiji pri preticanju.",
            "Gepek je mali zbog baterije smeštene ispod zadnjih sedišta.",
          ],
          summaries: [
            "Kralj gradskih gužvi kada su troškovi i pouzdanost na prvom mestu.",
            "Za porodična putovanja sa mnogo prtljaga prostor je ograničen.",
            "Nema mnogo automobila koji uz tako male troškove voze tako glatko.",
          ],
          mileageBase: 120000,
        },
      },
      {
        key: "1-33",
        engine: "1.33 Dual VVT-i",
        fuel: "petrol",
        hp: 99,
        gearbox: "manual",
        body: "hatchback",
        weightKg: 1040,
        zeroTo100Sec: 11.8,
        consumptionL100km: 5.0,
        safetyRating: 5,
        equipment: "Klima uređaj; Radio sa USB/AUX ulazom; Električni podizači stakala; Centralno zaključavanje",
        prices: [
          { modelYear: 2013, medianEur: 5900, adsCount: 21 },
          { modelYear: 2015, medianEur: 6600, adsCount: 16 },
          { modelYear: 2016, medianEur: 7100, adsCount: 13 },
        ],
      },
    ],
    issues: [
      {
        key: "baterija-kontakti",
        variantKey: "1-5-hybrid",
        title: "Korozija kontakata hibridne baterije",
        description:
          "Vlaga i so mogu da oksidiraju kontakte na hladnjaku hibridne baterije, što dovodi do povremenih upozorenja na instrument tabli.",
        severity: "medium",
        estimatedRepairCostEur: 380,
      },
      {
        key: "lezaj-tocka",
        title: "Buka ležaja zadnjeg točka",
        description:
          "Ležaj zadnjeg točka se oglašava hučanjem koje se pojačava u krivinama i zahteva pravovremenu zamenu.",
        severity: "low",
        estimatedRepairCostEur: 140,
      },
      {
        key: "poklopac-ventila",
        variantKey: "1-33",
        title: "Curenje ulja na poklopcu ventila",
        description:
          "Zaptivka poklopca ventila vremenom stvrdne, pa se oko gornjeg dela motora pojave manje mrlje od ulja.",
        severity: "low",
        estimatedRepairCostEur: 120,
      },
    ],
  },
  {
    key: "tucson3",
    make: "Hyundai",
    model: "Tucson",
    generation: "III (TL)",
    productionFrom: 2015,
    productionTo: 2020,
    variants: [
      {
        key: "1-6-gdi",
        engine: "1.6 GDI",
        fuel: "petrol",
        hp: 132,
        gearbox: "manual",
        body: "suv",
        weightKg: 1495,
        zeroTo100Sec: 11.5,
        consumptionL100km: 7.1,
        safetyRating: 5,
        equipment:
          "Klima uređaj; Parking senzori pozadi; Multimedija; Kamera za rikverc; Tempomat; Krovne šine",
        prices: [
          { modelYear: 2016, medianEur: 13500, adsCount: 12 },
          { modelYear: 2017, medianEur: 14600, adsCount: 9 },
          { modelYear: 2018, medianEur: 15800, adsCount: 7 },
        ],
        reviews: {
          count: 2,
          ratings: { reliability: 4, runningCosts: 3, comfort: 4, performance: 3, partsAvailability: 4 },
          pros: [
            "Visok položaj za volanom daje dobar pregled i lakše se ulazi i izlazi.",
            "Kabina je prostrana i udobna za pet putnika na kraćim relacijama.",
            "Oprema je bogata za cenu u ovoj klasi.",
          ],
          cons: [
            "Benzinski motor bez turba je tromiji na otvorenom putu.",
            "Potrošnja u gradskoj vožnji lako prelazi devet litara.",
          ],
          summaries: [
            "Dobar porodični SUV ako većinu vožnje obavljate u gradu.",
            "Za česte autoputske relacije bolji izbor je jača motorizacija.",
          ],
          mileageBase: 145000,
        },
      },
      {
        key: "2-0-crdi",
        engine: "2.0 CRDi",
        fuel: "diesel",
        hp: 136,
        gearbox: "automatic",
        body: "suv",
        weightKg: 1680,
        zeroTo100Sec: 10.9,
        consumptionL100km: 6.5,
        safetyRating: 5,
        equipment:
          "Dvozonska klima; Tempomat; Parking senzori pozadi; Kamera za rikverc; Navigacija; Krovne šine; Grejanje prednjih sedišta",
        prices: [
          { modelYear: 2016, medianEur: 15200, adsCount: 10, ageInDays: 37 },
          { modelYear: 2018, medianEur: 17000, adsCount: 8 },
          { modelYear: 2019, medianEur: 18400, adsCount: 6 },
        ],
        reviews: {
          count: 6,
          ratings: { reliability: 4, runningCosts: 3, comfort: 5, performance: 4, partsAvailability: 4 },
          pros: [
            "Motor ima dovoljno snage za preticanje i sa punim autom.",
            "Automatski menjač menja glatko, a kabina je veoma tiha na autoputu.",
            "Prostor pozadi i gepek odgovaraju potrebama porodice.",
          ],
          cons: [
            "Potrošnja dizela u gradskoj vožnji zna da bude viša od očekivane.",
            "Servis automatskog menjača i pogona nije jeftin.",
          ],
          summaries: [
            "Udoban i prostran SUV za porodična putovanja.",
            "Vredi proveriti istoriju servisa menjača i stanje uljnog hladnjaka.",
            "Za svoju veličinu iznenađujuće lako se vozi u gradu.",
          ],
          mileageBase: 150000,
        },
      },
    ],
    issues: [
      {
        key: "senzor-usisa",
        variantKey: "1-6-gdi",
        title: "Kvar senzora pritiska u usisnoj grani",
        description:
          "Pogrešna očitavanja senzora dovode do neravnomernog rada na leru i povećane potrošnje goriva.",
        severity: "medium",
        estimatedRepairCostEur: 190,
      },
      {
        key: "semering-radilice",
        variantKey: "2-0-crdi",
        title: "Curenje ulja na zadnjem semeringu radilice",
        description:
          "Zadnji semering radilice vremenom propušta ulje između motora i menjača, što zahteva obimniju popravku.",
        severity: "medium",
        estimatedRepairCostEur: 280,
      },
      {
        key: "izduv",
        title: "Korozija nosača izduvnog sistema",
        description:
          "Nosači i zaštitne ploče izduva rđaju zbog soli na putevima i mogu prouzrokovati vibracije u kabini.",
        severity: "low",
        estimatedRepairCostEur: 160,
      },
    ],
  },
  {
    key: "bmw3",
    make: "BMW",
    model: "Serija 3",
    generation: "F30",
    productionFrom: 2011,
    productionTo: 2019,
    variants: [
      {
        key: "2-0d-320d",
        engine: "2.0d (320d)",
        fuel: "diesel",
        hp: 190,
        gearbox: "automatic",
        body: "sedan",
        weightKg: 1505,
        zeroTo100Sec: 7.3,
        consumptionL100km: 4.6,
        safetyRating: 5,
        equipment:
          "Dvozonska klima; Kožna sedišta; Navigacija; Parking senzori napred i pozadi; Kamera za rikverc; Tempomat; LED svetla",
        prices: [
          { modelYear: 2013, medianEur: 13800, adsCount: 14 },
          { modelYear: 2015, medianEur: 15600, adsCount: 11 },
          { modelYear: 2017, medianEur: 17500, adsCount: 8 },
        ],
        reviews: {
          count: 6,
          ratings: { reliability: 4, runningCosts: 3, comfort: 5, performance: 5, partsAvailability: 3 },
          pros: [
            "Motor je snažan i istovremeno štedljiv na dužim putovanjima.",
            "Automatski menjač je brz i gladak, posebno u sportskom režimu.",
            "Kabina je tiha i udobna, sa odličnim sedištima za duga putovanja.",
          ],
          cons: [
            "Redovno održavanje i originalni delovi su skuplji nego kod prosečnog automobila.",
            "Posle veće kilometraže treba računati na troškove oko zaptivanja i hlađenja.",
          ],
          summaries: [
            "Za vozače koji vole dinamičnu vožnju i ne smetaju im veći troškovi održavanja.",
            "Polovni primerak treba pažljivo proveriti kod proverenog servisera.",
            "Na otvorenom putu je udoban i štedljiv, a u gradu i dalje veoma okretan.",
          ],
          mileageBase: 190000,
        },
      },
      {
        key: "2-0i-330i",
        engine: "2.0i (330i)",
        fuel: "petrol",
        hp: 252,
        gearbox: "automatic",
        body: "sedan",
        weightKg: 1545,
        zeroTo100Sec: 5.9,
        consumptionL100km: 6.5,
        safetyRating: 5,
        equipment:
          "Dvozonska klima; Sportska sedišta; Kožna sedišta; Navigacija; Parking senzori napred i pozadi; Kamera za rikverc; Adaptivno oslanjanje; LED svetla",
        prices: [
          { modelYear: 2013, medianEur: 15900, adsCount: 7 },
          { modelYear: 2015, medianEur: 17600, adsCount: 5 },
          { modelYear: 2016, medianEur: 18800, adsCount: 4 },
        ],
        reviews: {
          count: 3,
          ratings: { reliability: 4, runningCosts: 2, comfort: 4, performance: 5, partsAvailability: 3 },
          pros: [
            "Ubrzanje je impresivno, a motor se lako vrti do visokih obrtaja.",
            "Zadnji pogon i balansirana šasija čine vožnju veoma zabavnom.",
            "Oprema uključuje sportska sedišta i adaptivno oslanjanje.",
          ],
          cons: [
            "Potrošnja goriva je visoka kada se auto vozi kako mu i priliči.",
            "Troškovi održavanja i osiguranja su iznad proseka.",
          ],
          summaries: [
            "Pravi sportski sedan za entuzijaste, ali ne i najjeftiniji za posedovanje.",
            "Pre kupovine obavezno proveriti istoriju servisa i stanje razvodnog lanca.",
          ],
          mileageBase: 140000,
        },
      },
    ],
    issues: [
      {
        key: "lanac-razvoda",
        variantKey: "2-0i-330i",
        title: "Istezanje lanca razvoda",
        description:
          "Na demo primercima sa 2.0i motorom lanac razvoda se vremenom istegne i počne da zvecka na hladnom startu.",
        severity: "high",
        estimatedRepairCostEur: 950,
      },
      {
        key: "kuciste-filtera",
        variantKey: "2-0d-320d",
        title: "Curenje ulja na kućištu filtera ulja",
        description:
          "Zaptivka kućišta filtera ulja stvrdne usled toplote, pa ulje kaplje na prednji deo motora.",
        severity: "medium",
        estimatedRepairCostEur: 300,
      },
      {
        key: "led-zadnja-svetla",
        title: "Kvar LED modula zadnjih svetala",
        description:
          "Pojedinačne diode u zadnjim svetlima mogu da oslabe ili prestanu da rade, što zahteva zamenu modula.",
        severity: "low",
        estimatedRepairCostEur: 150,
      },
    ],
  },
  {
    key: "duster1",
    make: "Dacia",
    model: "Duster",
    generation: "I",
    productionFrom: 2010,
    productionTo: 2017,
    variants: [
      {
        key: "1-5-dci",
        engine: "1.5 dCi",
        fuel: "diesel",
        hp: 110,
        gearbox: "manual",
        body: "suv",
        weightKg: 1280,
        zeroTo100Sec: 11.8,
        consumptionL100km: 5.3,
        safetyRating: 3,
        equipment:
          "Klima uređaj; Električni podizači stakala napred; Radio sa USB/AUX ulazom; Krovne šine; Maglenke",
        prices: [
          { modelYear: 2013, medianEur: 6800, adsCount: 29 },
          { modelYear: 2015, medianEur: 7600, adsCount: 23 },
          { modelYear: 2016, medianEur: 8300, adsCount: 18 },
        ],
        reviews: {
          count: 6,
          ratings: { reliability: 4, runningCosts: 4, comfort: 3, performance: 3, partsAvailability: 5 },
          pros: [
            "Za relativno malo novca dobija se pravi terenac sa visokim klirensom.",
            "Delovi su jeftini i dostupni, a popravke mogu da urade i manje radionice.",
            "Dizel motor je štedljiv i pouzdan uz redovno održavanje.",
          ],
          cons: [
            "Kabina je bučna na autoputu, a materijali deluju jeftino.",
            "Udobnost na dužim putovanjima zaostaje za savremenijim SUV modelima.",
          ],
          summaries: [
            "Odličan izbor za seoske puteve i vozače sa ograničenim budžetom.",
            "Nije auto za uživanje u vožnji, ali zato retko kad izneveri.",
            "Za prvog polovnjaka koji treba da izdrži sve uslove, razuman izbor.",
          ],
          mileageBase: 160000,
        },
      },
      {
        key: "1-6-tng",
        engine: "1.6 16V TNG",
        fuel: "lpg",
        hp: 105,
        gearbox: "manual",
        body: "suv",
        weightKg: 1260,
        zeroTo100Sec: 12.0,
        consumptionL100km: 8.8,
        safetyRating: 3,
        equipment: "Klima uređaj; Radio sa USB/AUX ulazom; Centralno zaključavanje; Krovne šine",
        prices: [
          { modelYear: 2012, medianEur: 5800, adsCount: 11 },
          { modelYear: 2014, medianEur: 6600, adsCount: 10 },
          { modelYear: 2016, medianEur: 7300, adsCount: 8 },
        ],
        reviews: {
          count: 3,
          ratings: { reliability: 4, runningCosts: 5, comfort: 3, performance: 2, partsAvailability: 5 },
          pros: [
            "TNG pogon znatno smanjuje troškove goriva za vozače sa većom kilometražom.",
            "Motor je jednostavan za održavanje i servis ne zahteva skupu dijagnostiku.",
            "Visok klirens pomaže na neravnim lokalnim putevima.",
          ],
          cons: [
            "Snaga je skromna, posebno kada je auto pun i kada se vozi uzbrdo.",
            "Gepek je manji zbog rezervoara za TNG.",
          ],
          summaries: [
            "Ekonomičan izbor za svakodnevnu vožnju van grada.",
            "Za mirnu vožnju i niske troškove goriva ovo je razuman izbor.",
          ],
          mileageBase: 170000,
        },
      },
    ],
    issues: [
      {
        key: "kvacilo",
        variantKey: "1-5-dci",
        title: "Brzo trošenje kvačila u gradskoj vožnji",
        description:
          "Česta polaskanja na uzbrdicama i u gužvi ubrzavaju trošenje kvačila, pa treba proveriti kada je poslednji put zamenjeno.",
        severity: "medium",
        estimatedRepairCostEur: 360,
      },
      {
        key: "nosiaci-branika",
        title: "Pucanje plastičnih nosača prednjeg branika",
        description:
          "Plastični nosači lako pucaju pri lakšem kontaktu sa ivicnjacima ili na neravnim putevima.",
        severity: "low",
        estimatedRepairCostEur: 100,
      },
      {
        key: "hladjenje",
        variantKey: "1-6-tng",
        title: "Slabije hlađenje motora pri vožnji uzbrdo",
        description:
          "Prljav hladnjak i dotrajala pumpa za vodu mogu dovesti do podizanja temperature motora na dugim usponima.",
        severity: "medium",
        estimatedRepairCostEur: 210,
      },
    ],
  },
];

const DEMO_AUTHORS = [
  "Miloš J.",
  "Jelena R.",
  "Nenad P.",
  "Ivana T.",
  "Stefan M.",
  "Ana K.",
  "Dragan V.",
  "Marija S.",
  "Nikola Đ.",
  "Tamara L.",
  "Petar B.",
  "Katarina N.",
  "Marko G.",
  "Bojana Č.",
  "Luka Z.",
  "Sanja F.",
  "Vladimir O.",
  "Mina H.",
  "Aleksandar D.",
  "Tijana V.",
] as const;

/** Repeating offsets keep individual ratings varied while the average stays near the profile target. */
const RATING_PATTERN = [0, 1, 0, -1, 1, 0, 0, -1] as const;

function patternAt(index: number): number {
  const length = RATING_PATTERN.length;
  const normalized = ((index % length) + length) % length;
  return RATING_PATTERN[normalized] ?? 0;
}

function pick<T>(items: readonly T[], index: number, fallback: T): T {
  if (items.length === 0) return fallback;
  const normalized = ((index % items.length) + items.length) % items.length;
  return items[normalized] ?? fallback;
}

function clampRating(value: number): number {
  return Math.min(5, Math.max(1, Math.round(value)));
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function daysAgo(days: number, now: Date): Date {
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date;
}

export function buildDemoPrices(
  variant: DemoVariantSeed,
  options: { carKey: string; variantIndex: number; now?: Date },
): PriceInput[] {
  const now = options.now ?? new Date();
  return variant.prices.map((seed, priceIndex) => {
    const ageInDays = seed.ageInDays ?? 2 + ((options.variantIndex * 3 + priceIndex * 2) % 7);
    return priceInputSchema.parse({
      modelYear: seed.modelYear,
      minEur: roundTo(seed.medianEur * 0.88, 50),
      medianEur: seed.medianEur,
      maxEur: roundTo(seed.medianEur * 1.12, 50),
      adsCount: seed.adsCount,
      source: DEMO_PRICE_SOURCE,
      sourceUrl: demoUrl(`${options.carKey}/${variant.key}/cene/${seed.modelYear}`),
      date: daysAgo(ageInDays, now),
      isDemo: true,
    });
  });
}

export function buildDemoReviews(
  variant: DemoVariantSeed,
  options: { variantIndex: number },
): ReviewInput[] {
  const profile = variant.reviews;
  if (!profile) return [];

  const pendingCount = profile.pendingCount ?? 0;
  const total = profile.count + pendingCount;
  const rows: ReviewInput[] = [];

  for (let i = 0; i < total; i += 1) {
    const k = i + options.variantIndex;
    const pro = pick(profile.pros, k, "Auto se u svakodnevnoj vožnji ponaša predvidljivo.");
    const con = pick(
      profile.cons,
      k + Math.floor(k / Math.max(profile.pros.length, 1)),
      "Ima sitnih nedostataka koje treba prihvatiti kod polovnjaka.",
    );
    const summary = pick(
      profile.summaries,
      k * 2 + Math.floor(i / 3),
      "Ukupan utisak je pozitivan za cenu koju sam platio.",
    );

    rows.push(
      reviewInputSchema.parse({
        author: `DEMO — ${pick(DEMO_AUTHORS, options.variantIndex * 3 + i, "Vlasnik")}`,
        reliability: clampRating(profile.ratings.reliability + patternAt(k)),
        runningCosts: clampRating(profile.ratings.runningCosts + patternAt(k + 2)),
        comfort: clampRating(profile.ratings.comfort + patternAt(k + 4)),
        performance: clampRating(profile.ratings.performance + patternAt(k + 6)),
        partsAvailability: clampRating(profile.ratings.partsAvailability + patternAt(k + 1)),
        text: `${pro} ${con} ${summary}`,
        mileage: roundTo(profile.mileageBase + ((i * 13500 + options.variantIndex * 2500) % 45000), 1000),
        monthsOwned: 8 + ((options.variantIndex * 5 + i * 7) % 40),
        approved: i < profile.count,
        isDemo: true,
      }),
    );
  }

  return rows;
}

export type PreparedDemoVariant = {
  key: string;
  data: VariantInput;
  prices: PriceInput[];
  reviews: ReviewInput[];
};

export type PreparedDemoIssue = {
  data: KnownIssueInput;
  variantKey?: string;
};

export type PreparedDemoCar = {
  key: string;
  data: CarModelInput;
  variants: PreparedDemoVariant[];
  issues: PreparedDemoIssue[];
};

/**
 * Validates and expands all DEMO seed data in memory.
 * Throws on invalid input, missing references or prices outside production years.
 */
export function prepareDemoData(options: { now?: Date } = {}): PreparedDemoCar[] {
  let variantIndex = 0;

  const allDemoCars = [...demoCars, ...classicDemoCars];

  return allDemoCars.map((car) => {
    const { key: carKey, variants: variantSeeds, issues: issueSeeds, ...carFields } = car;

    const model = carModelInputSchema.parse({
      ...carFields,
      isDemo: true,
      sourceUrl: demoUrl(carKey),
    });

    const variants: PreparedDemoVariant[] = variantSeeds.map((variant) => {
      const { key: variantKey, prices: priceSeeds, reviews: _reviews, ...variantFields } = variant;

      const data = variantInputSchema.parse({
        ...variantFields,
        isDemo: true,
        sourceUrl: demoUrl(`${carKey}/${variantKey}`),
      });

      if (priceSeeds.length === 0) {
        throw new Error(`DEMO greška: ${carKey}/${variantKey} nema nijednu cenu.`);
      }

      const seenYears = new Set<number>();
      for (const price of priceSeeds) {
        if (price.modelYear < model.productionFrom || price.modelYear > model.productionTo) {
          throw new Error(
            `DEMO greška: ${carKey}/${variantKey} ima cenu za ${price.modelYear} izvan godina proizvodnje.`,
          );
        }
        if (seenYears.has(price.modelYear)) {
          throw new Error(`DEMO greška: ${carKey}/${variantKey} ima duplirano godište ${price.modelYear}.`);
        }
        seenYears.add(price.modelYear);
      }

      const prices = buildDemoPrices(variant, { carKey, variantIndex, now: options.now });
      const reviews = buildDemoReviews(variant, { variantIndex });
      variantIndex += 1;

      return { key: variantKey, data, prices, reviews };
    });

    const variantKeys = new Set(variants.map((variant) => variant.key));
    const issues: PreparedDemoIssue[] = issueSeeds.map((issue) => {
      const { key: issueKey, variantKey, ...issueFields } = issue;

      if (variantKey !== undefined && !variantKeys.has(variantKey)) {
        throw new Error(
          `DEMO greška: problem ${carKey}/${issueKey} referencira nepoznatu varijantu ${variantKey}.`,
        );
      }

      const data = knownIssueInputSchema.parse({
        ...issueFields,
        isDemo: true,
        sourceUrl: demoUrl(`${carKey}/problemi/${issueKey}`),
      });

      return variantKey === undefined ? { data } : { data, variantKey };
    });

    return { key: carKey, data: model, variants, issues };
  });
}
