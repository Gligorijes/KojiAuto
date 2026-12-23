import { expect, test, type Page } from "@playwright/test";
import { generateTotpCode } from "../src/lib/auth-token";

const ADMIN_EMAIL = "admin@koji-auto.local";
const ADMIN_PASSWORD = "e2e-admin-lozinka";

test.describe.configure({ mode: "serial" });

async function loginAsAdmin(page: Page, code = ""): Promise<void> {
  await page.goto("/admin/prijava");
  await page.getByLabel("Email adresa").fill(ADMIN_EMAIL);
  await page.getByLabel("Lozinka").fill(ADMIN_PASSWORD);
  if (code) await page.getByLabel("Kod za dvofaktorsku prijavu").fill(code);
  await page.getByRole("button", { name: "Prijavi se" }).click();
}

let reviewVariantHref = "";

test("početna: filteri, rangiranje, DEMO oznake i prazno stanje", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Nađi pravi polovni auto.");
  await expect(page.getByRole("heading", { name: /Pronašli smo 49 automobila/ })).toBeVisible();
  await expect(page.locator("#rezultati article")).toHaveCount(49);
  await expect(page.locator("#rezultati article").first().locator('svg[role="img"]')).toBeVisible();

  await page.getByRole("radio", { name: /Sportski/ }).check();
  await page.getByLabel("Maksimalni budžet (€)").fill("12000");
  await page.getByLabel("Gorivo", { exact: true }).selectOption("diesel");
  await page.getByRole("button", { name: /Prikaži rangiranu listu/ }).click();

  await expect(page).toHaveURL(/stil=sporty/);
  await expect(page).toHaveURL(/budzet=12000/);
  await expect(page).toHaveURL(/gorivo=diesel/);
  await expect(page.getByRole("heading", { name: /Pronašli smo 21 automobil/ })).toBeVisible();
  await expect(page.locator("#rezultati article")).toHaveCount(21);

  const firstCard = page.locator("#rezultati article").first();
  await expect(firstCard).toContainText("DEMO");
  await expect(firstCard).toContainText("Zašto se ističe");
  await expect(firstCard).toContainText("Na šta obratiti pažnju");
  await expect(firstCard).toContainText("Tipični kvarovi");
  await expect(firstCard).toContainText("Datum cene:");

  await page.goto("/?budzet=500&gorivo=electric");
  await expect(page.getByRole("heading", { name: "Nema rezultata za izabrane filtere" })).toBeVisible();

  // Universal quick search: one free-form query fills the filters and finds the car.
  await page.goto("/");
  const quickInput = page.getByLabel("Ukucajte marku, model, gorivo, godište, budžet ili stil");
  await quickInput.fill("golf dizel 2016 do 12000");
  await page.getByRole("button", { name: "Nađi auto", exact: true }).click();
  await expect(page).toHaveURL(/q=golf/);
  await expect(page.getByText("Prepoznato iz upita:")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Pronašli smo 1 automobil/ })).toBeVisible();
  await expect(page.locator("#rezultati article").first()).toContainText("Volkswagen Golf 1.6 TDI");
  await expect(page.locator("#filter-budzet")).toHaveValue("12000");
  await expect(page.locator("#filter-gorivo")).toHaveValue("diesel");

  // Year-range quick search: both year selects are prefilled and only 2000-2010 DEMO models match.
  await page.goto("/?q=2000-2010");
  await expect(page.getByText("Prepoznato iz upita:")).toBeVisible();
  await expect(page.getByText("2000–2010.").first()).toBeVisible();
  await expect(page.locator("#filter-od")).toHaveValue("2000");
  await expect(page.locator("#filter-do-godine")).toHaveValue("2010");
  await expect(page.getByRole("heading", { name: /Pronašli smo 29 automobila/ })).toBeVisible();
  await expect(page.locator("#rezultati article")).toHaveCount(29);
  const classicCard = page.locator("#rezultati article").first();
  await expect(classicCard.locator('svg[role="img"]')).toBeVisible();
  await expect(classicCard.getByRole("heading", { level: 3 })).toBeVisible();

  // Unrecognised text never blocks the buyer: parsed filters still produce results + a notice.
  await page.goto("/?q=mercedes%20do%2010000");
  await expect(page.getByText(/Nema poklapanja za „mercedes“/)).toBeVisible();
  await expect(page.locator("#rezultati article").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /Pronašli smo \d+ automobil/ })).toBeVisible();
});

test("detalj, kalkulator troškova, izveštaj i predlog ispravke", async ({ page }) => {
  await page.goto("/");
  const detailHref = await page
    .locator("#rezultati article a[href^='/automobili/']")
    .first()
    .getAttribute("href");
  expect(detailHref).toBeTruthy();
  const variantId = detailHref!.split("/automobili/")[1]!.split("?")[0]!;

  await page.goto(detailHref!);
  await expect(page.getByRole("heading", { name: "Ocena za stil: Najbolja kupovina" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Koliko košta godišnje?" })).toBeVisible();

  // Ownership calculator starts empty; entering costs produces a non-zero estimate.
  await page.getByLabel(/Cena goriva/).fill("1.8");
  await page.getByLabel("Registracija godišnje (€)").fill("200");
  await page.getByLabel("Osiguranje godišnje (€)").fill("150");
  await page.getByLabel("Redovan servis godišnje (€)").fill("250");
  await page.getByLabel("Gume godišnje (€)").fill("100");
  await expect(page.getByText(/Ukupno godišnje/)).toBeVisible();
  await expect(page.getByText("Unesite cenu energenta i troškove")).toHaveCount(0);

  // Printable report with generated checklist.
  await page.getByRole("link", { name: "Štampaj izveštaj / PDF" }).click();
  await expect(page).toHaveURL(/\/izvestaj/);
  await expect(page.getByRole("heading", { name: "Checklista za obilazak i pregled" })).toBeVisible();
  await expect(page.getByText("Dokumentacija i istorija").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Štampaj \/ sačuvaj kao PDF/ })).toBeVisible();

  // Public spec correction suggestion (later approved in the admin test).
  await page.goto(`/automobili/${variantId}/ispravka`);
  await page.getByLabel("Koje polje želite da ispravite?").selectOption("hp");
  await page.getByLabel("Predložena vrednost").fill("120");
  await page.getByLabel("URL izvora koji dokazuje ispravku").fill("https://example.com/e2e-izvor");
  await page.getByRole("button", { name: /Pošalji predlog ispravke/ }).click();
  await expect(page.getByText("Predlog ispravke je poslat administratoru na proveru.")).toBeVisible();
});

test("admin: prijava, ispravke, moderacija, CSV čarobnjak i odjava", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/prijava/);

  await page.getByLabel("Email adresa").fill(ADMIN_EMAIL);
  await page.getByLabel("Lozinka").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Prijavi se" }).click();
  await expect(page.getByRole("heading", { name: "Pregled", level: 1 })).toBeVisible();

  // Approve the spec correction submitted in the previous test.
  await page.goto("/admin/ispravke");
  await expect(page.getByRole("heading", { name: /Na čekanju \(1\)/ })).toBeVisible();
  await page.getByRole("button", { name: "Prihvati i primeni" }).click();
  await expect(page.getByText("Trenutno nema predloga ispravki na čekanju.")).toBeVisible();
  await expect(page.getByText("Završene odluke (poslednjih 1)")).toBeVisible();

  // Moderate a pending DEMO review.
  await page.goto("/admin/osvrti");
  await expect(page.getByRole("heading", { name: "Na čekanju (3)" })).toBeVisible();
  await page.getByRole("button", { name: "Odobri i objavi" }).first().click();
  await expect(page.getByRole("heading", { name: "Na čekanju (2)" })).toBeVisible();

  // CSV wizard: mapping preview + server-side validation error for an unknown variant.
  await page.goto("/admin/cene");
  await expect(page.locator('[data-csv-wizard][data-hydrated="true"]')).toBeVisible();
  const csv = [
    "sifra,godiste,min,med,max,oglasi,izvor,url,datum",
    "nepostojeca-varijanta,2018,9000,10000,11000,5,Ručni unos,https://example.com/csv,2026-12-10",
  ].join("\n");
  await page.locator("#csv-file").setInputFiles({
    name: "cene.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv, "utf8"),
  });
  await expect(page.getByText("1. Poveži kolone iz CSV-a sa poljima")).toBeVisible();
  const map = (column: string, header: string) =>
    page.getByLabel(`Mapiranje kolone ${column}`, { exact: true }).selectOption(header);
  await map("variantId", "sifra");
  await map("modelYear", "godiste");
  await map("minEur", "min");
  await map("medianEur", "med");
  await map("maxEur", "max");
  await map("adsCount", "oglasi");
  await map("source", "izvor");
  await map("sourceUrl", "url");
  await map("date", "datum");
  await expect(page.getByRole("columnheader", { name: "variantId" })).toBeVisible();
  await page.getByRole("button", { name: /Uvezi 1 cenu/ }).click();
  await expect(page.getByText("CSV nije uvezen")).toBeVisible();
  await expect(page.getByText(/Nepoznata varijanta/)).toBeVisible();

  // Role-protected and admin-only pages load.
  await page.goto("/admin/obavestenja");
  await expect(page.getByRole("heading", { name: "Obaveštenja i emailovi" })).toBeVisible();
  await page.goto("/admin/nalozi");
  await expect(page.getByRole("heading", { name: "Administratorski nalozi" })).toBeVisible();
  await page.goto("/admin/revizija");
  await expect(page.getByRole("heading", { name: "Revizija izmena" })).toBeVisible();
  await expect(page.getByText("correction.approve").first()).toBeVisible();
  await expect(page.getByText("review.approve").first()).toBeVisible();

  // Profile + logout.
  await page.goto("/admin/profil");
  await expect(page.getByRole("heading", { name: "Moj profil i bezbednost" })).toBeVisible();
  await page.getByRole("button", { name: "Odjavi se" }).click();
  await expect(page).toHaveURL(/\/admin\/prijava/);
});

test("2FA: uključivanje, prijava sa kodom i isključivanje", async ({ page }) => {
  await loginAsAdmin(page);
  await expect(page.getByRole("heading", { name: "Pregled", level: 1 })).toBeVisible();

  await page.goto("/admin/profil");
  await page.getByRole("button", { name: /Uključi 2FA/ }).click();
  await expect(page.getByText("Tajni ključ (ručni unos):")).toBeVisible();
  const secret = (await page.locator("code").first().innerText()).trim();
  expect(secret).toMatch(/^[A-Z2-7]{16,}$/);

  await page.getByLabel("Kod iz authenticator aplikacije").fill(generateTotpCode(secret));
  await page.getByRole("button", { name: /Potvrdi i uključi 2FA/ }).click();
  await expect(page.getByText("Uključena", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Odjavi se" }).click();
  await expect(page).toHaveURL(/\/admin\/prijava/);

  // Password alone is not enough now.
  await loginAsAdmin(page);
  await expect(
    page.getByText("Unesite 6-cifreni kod iz aplikacije za dvofaktorsku prijavu."),
  ).toBeVisible();

  // With the TOTP code login succeeds.
  await loginAsAdmin(page, generateTotpCode(secret));
  await expect(page.getByRole("heading", { name: "Pregled", level: 1 })).toBeVisible();

  await page.goto("/admin/profil");
  await page.getByLabel("Potvrdi lozinku za isključivanje 2FA").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Isključi 2FA" }).click();
  await expect(page.getByText("Isključena", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Odjavi se" }).click();
});

test("sačuvana pretraga: potvrda, upravljanje i probno obaveštenje u outbox-u", async ({ page }) => {
  await page.goto("/?budzet=12000&gorivo=diesel&stil=best_buy#rezultati");
  await expect(page.getByRole("heading", { name: /Pronašli smo 21 automobil/ })).toBeVisible();

  await page.getByRole("button", { name: "Sačuvaj pretragu i primi obaveštenja" }).click();
  await page.getByLabel("Email za obaveštenja").fill("kupac@example.com");
  await page.getByRole("button", { name: "Sačuvaj pretragu", exact: true }).click();
  await expect(page.getByText(/Pretraga je sačuvana/)).toBeVisible();
  await page.getByRole("link", { name: /Otvori sačuvanu pretragu/ }).click();

  await expect(page).toHaveURL(/\/pretrage\//);
  await expect(page.getByRole("heading", { name: "Vaša pretraga automobila" })).toBeVisible();
  await expect(page.getByText(/Stil: Najbolja kupovina/)).toBeVisible();

  await page.getByRole("button", { name: "Pošalji probno obaveštenje" }).click();
  await expect(page.getByText(/Probno obaveštenje je poslato/)).toBeVisible();

  // Outbox contains confirmation + test email (dev outbox without Resend).
  await loginAsAdmin(page);
  await expect(page.getByRole("heading", { name: "Pregled", level: 1 })).toBeVisible();
  await page.goto("/admin/obavestenja");
  await expect(page.getByText("kupac@example.com").first()).toBeVisible();
  await expect(page.getByText("Sačuvana pretraga — potvrda").first()).toBeVisible();
  await expect(page.getByText("Sačuvana pretraga — probno").first()).toBeVisible();

  // Cron endpoint without secret is rejected, with secret works.
  const unauthorized = await page.request.post("/api/cron/notifications");
  expect(unauthorized.status()).toBe(401);
  const authorized = await page.request.post("/api/cron/notifications", {
    headers: { Authorization: "Bearer e2e-cron-tajna" },
  });
  expect(authorized.status()).toBe(200);
  const body = (await authorized.json()) as { ok: boolean; checked: number };
  expect(body.ok).toBe(true);
  expect(body.checked).toBeGreaterThanOrEqual(1);

  await page.getByRole("button", { name: "Odjavi se" }).click();
});

test("osvrt: email verifikacija, fotografija, popravka, odobrenje, korisno i prijava", async ({
  page,
}) => {
  await page.goto("/");
  const href = await page
    .locator("#rezultati article a[href^='/automobili/']")
    .first()
    .getAttribute("href");
  expect(href).toBeTruthy();
  reviewVariantHref = href!;
  const variantId = reviewVariantHref.split("/automobili/")[1]!.split("?")[0]!;

  await page.goto(`/automobili/${variantId}/osvrt`);
  await page.getByLabel("Ime ili nadimak").fill("E2E Vlasnik");
  await page.getByLabel("Email (opciono)").fill("vlasnik@example.com");
  await page.getByRole("radio", { name: "Pouzdanost: 5 od 5" }).check({ force: true });
  await page.getByRole("radio", { name: "Troškovi održavanja: 4 od 5" }).check({ force: true });
  await page.getByRole("radio", { name: "Komfor: 4 od 5" }).check({ force: true });
  await page.getByRole("radio", { name: "Performanse: 3 od 5" }).check({ force: true });
  await page.getByRole("radio", { name: "Dostupnost delova: 5 od 5" }).check({ force: true });
  await page
    .getByLabel("Vaše iskustvo")
    .fill("Ovo je probni E2E osvrt sa fotografijom i podatkom o popravci, originalno napisan za test.");
  await page.getByLabel("Kilometraža (km)").fill("88000");
  await page.getByLabel("Koliko meseci ste vlasnik?").fill("14");
  await page.getByLabel("Opis popravke").fill("Zamena zadnjih kočionih pločica.");
  await page.getByLabel("Trošak popravke (€)").fill("120");
  await page.locator("#review-photo").setInputFiles({
    name: "auto.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await page.getByRole("button", { name: "Pošalji na moderaciju" }).click();
  await expect(page.getByText(/Na vaš email smo poslali link za verifikaciju vlasništva/)).toBeVisible();

  // Admin reads the verification link from the dev outbox and confirms owner email.
  await loginAsAdmin(page);
  await expect(page.getByRole("heading", { name: "Pregled", level: 1 })).toBeVisible();
  await page.goto("/admin/obavestenja");
  const verificationText = await page
    .locator("article", { hasText: "vlasnik@example.com" })
    .filter({ hasText: "Verifikacija osvrta" })
    .locator("pre")
    .first()
    .textContent();
  const tokenMatch = verificationText?.match(/\/osvrti\/verifikacija\/([a-f0-9]+)/);
  expect(tokenMatch?.[1]).toBeTruthy();
  await page.goto(`/osvrti/verifikacija/${tokenMatch![1]}`);
  await expect(page).toHaveURL(/\/verifikacija\/uspeh/);
  await expect(page.getByText(/označen kao verifikovan vlasnik/)).toBeVisible();

  // Approve the verified review.
  await page.goto("/admin/osvrti");
  const pendingCard = page.locator("article", { hasText: "E2E Vlasnik" });
  await expect(pendingCard).toContainText("Verifikovan vlasnik");
  await expect(pendingCard.locator("img")).toBeVisible();
  await pendingCard.getByRole("button", { name: "Odobri i objavi" }).click();
  await expect(page.getByRole("heading", { name: "Na čekanju (2)" })).toBeVisible();
  const approvedCard = page.locator("article", { hasText: "E2E Vlasnik" });
  await expect(approvedCard).toContainText("Odobren");
  await expect(approvedCard).toContainText("Verifikovan vlasnik");

  // Public detail page: verified badge, photo, repair info, helpful vote, report flow.
  await page.goto(`${reviewVariantHref}${reviewVariantHref.includes("?") ? "&" : "?"}stil=best_buy#osvrti`);
  const publicCard = page.locator("#osvrti article", { hasText: "E2E Vlasnik" });
  await expect(publicCard).toContainText("Verifikovan vlasnik");
  await expect(publicCard.locator("img")).toBeVisible();
  await expect(publicCard).toContainText("Zamena zadnjih kočionih pločica.");
  await expect(publicCard).toContainText("120 €");

  await publicCard.getByRole("button", { name: /Korisno/ }).click();
  await expect(publicCard.getByRole("button", { name: /Korisno/ })).toContainText("(1)");
  await expect(publicCard).toContainText("Hvala! Vaš glas je zabeležen.");

  await publicCard.getByText("Prijavi osvrt").click();
  await publicCard.getByLabel("Razlog prijave").selectOption("spam");
  await publicCard.getByRole("button", { name: /Pošalji prijavu administratoru/ }).click();
  await expect(publicCard).toContainText("Prijava je poslana administratoru.");

  // Admin (still logged in from the verification step) sees and resolves the report.
  await page.goto("/admin/osvrti");
  await expect(page.getByRole("heading", { name: "Prijave osvrta (1)" })).toBeVisible();
  await page.getByRole("button", { name: "Označi prijave kao rešene" }).click();
  await expect(page.getByText("Otvorene prijave: 0")).toBeVisible();
});
