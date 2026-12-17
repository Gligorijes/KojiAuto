import type { CarSnapshot, IssueSnapshot, VariantSnapshot } from "./ranking";

export type ChecklistSection = {
  title: string;
  items: string[];
};

const GENERIC_DOCUMENT_ITEMS = [
  "Uporedite broj šasije (VIN) na vozilu, saobraćajnoj dozvoli i kupoprodajnom ugovoru.",
  "Proverite da li se prodavac u saobraćajnoj dozvoli poklapa sa licem koje prodaje vozilo (ili ima punomoćje).",
  "Zatražite servisnu knjigu i račune za redovne servise; proverite da li se kilometraža poklapa sa servisnom istorijom.",
  "Proverite datum isteka registracije, broj pređenih kilometara na tehničkom pregledu i eventualne zabeležene nedostatke.",
  "Proverite da vozilo nije pod hipotekom, leasingom ili zabranom otuđenja (izvod iz registra platnog prometa / registar zaloga).",
];

const GENERIC_TEST_DRIVE_ITEMS = [
  "Pokrenite motor na hladno i osluškujte neobične zvukove, vibracije ili dim iz auspuha.",
  "Proverite rad menjača na hladno i toplo: hladan start, promena stepena, trzaji, proklizavanje.",
  "Testirajte kočnice na pravom putu bez saobraćaja i proverite da li vozilo vuče na jednu stranu.",
  "Proverite upravljanje, oslanjanje i buku ležajeva na brzini iznad 60 km/h.",
  "Uključite klimu, grejanje, sva svetla, brisače, podizače stakala, multimediju i parking senzore.",
  "Proverite tragove korozije na podu, rubovima vrata, pragovima i ispod haube.",
  "Pregledajte gume: dubinu šare, starost (DOT) i da li su sve četiri iste marke i dimenzije.",
];

const SELLER_QUESTIONS = [
  "Koliko dugo je vozilo kod vas i zašto ga prodajete?",
  "Kada je poslednji put rađen veliki servis (kaiš/lanac, ulje, filteri, kočnice) i u kojoj radionici?",
  "Da li je vozilo učestvovalo u saobraćajnoj nezgodi i da li postoje računi za popravke?",
  "Da li je na vozilu ugrađena naknadna oprema (TNG, kuka, alu felne) i da li je upisana u dokumentaciju?",
  "Da li pristajete na pregled kod nezavisnog servisera pre kupovine?",
];

/** Builds a practical inspection checklist for a specific car variant plus its known issues. */
export function buildBuyerChecklist(
  car: Pick<CarSnapshot, "make" | "model" | "generation" | "productionFrom" | "productionTo">,
  variant: Pick<VariantSnapshot, "engine" | "fuel" | "issues" | "equipment">,
): ChecklistSection[] {
  const issueItems = variant.issues.map(issueLine);
  const equipmentItems = variant.equipment
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => `Proverite da li je oprema iz spiska ispravna i ugrađena: ${item}.`);

  return [
    {
      title: "Dokumentacija i istorija",
      items: GENERIC_DOCUMENT_ITEMS,
    },
    {
      title: "Mehanika i poznati kvarovi",
      items: [
        ...issueItems,
        "Proverite nivo i boju motornog ulja, kao i da li ima tragova curenja ispod motora i menjača.",
        "Proverite nivo rashladne tečnosti i da li u posudi ima mehurića ili tragova ulja.",
        "Proverite napon akumulatora i rad alternatora.",
      ],
    },
    {
      title: "Probna vožnja",
      items: GENERIC_TEST_DRIVE_ITEMS,
    },
    {
      title: "Oprema koju treba proveriti",
      items: equipmentItems.length > 0 ? equipmentItems : ["Prodavac nije naveo dodatnu opremu — proverite osnovnu opremu uživo."],
    },
    {
      title: `Pitanja za prodavca (${car.make} ${car.model} ${variant.engine}, ${car.productionFrom}–${car.productionTo}.)`,
      items: [
        ...SELLER_QUESTIONS,
        ...(variant.issues.length > 0
          ? [
              `Da li se neki od poznatih kvarova (${variant.issues.map((issue) => issue.title).join(", ")}) već pojavio i kako je rešen?`,
            ]
          : []),
      ],
    },
  ];
}

function issueLine(issue: IssueSnapshot): string {
  const mileage = issue.mileageRange ? ` (tipično ${issue.mileageRange})` : "";
  return `Proverite zbog poznatog kvara: ${issue.title}${mileage}. ${issue.description}`;
}
