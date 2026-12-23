# KojiAuto

Web app that helps used-car buyers in Serbia choose a car. All user-facing text is in Serbian (Latin script), prices are in EUR, and the layout is mobile-first.

Implemented end to end: database + DEMO data, filtering and ranking, public pages with comparison, owner reviews with moderation and verification, a role-based admin panel, manual/CSV/API price management, saved-search notifications, printable inspection reports, 2FA, audit log, E2E tests and deployment helpers.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 |
| Language | TypeScript 5.9, `strict: true` |
| Database | Prisma 7 + SQLite (`better-sqlite3` driver adapter) |
| Styling | Tailwind CSS 4 |
| Validation | Zod 4 |
| Passwords / 2FA | Node `scrypt`, HMAC-signed session cookie, TOTP (RFC 6238), `qrcode` for the setup QR |
| Tests | Vitest 5 (unit) + Playwright (E2E) + GitHub Actions CI |

## Requirements

- Node.js 22.12+ (Node 24 recommended; verified on Node 24.18)
- npm
- Optional: Docker 29+ for the container setup
- Optional: Playwright browsers (`npx playwright install chromium`) for E2E

## Run locally

```bash
npm install          # installs dependencies and runs `prisma generate`
npm run db:setup     # applies migrations and loads the DEMO dataset + default admin
npm run dev          # http://localhost:3000
```

`.env` is already included locally. On a fresh clone, copy `.env.example` to `.env` first.

### Admin panel

- URL: `http://localhost:3000/admin/prijava` (linked as „Administracija“ in the footer)
- Development login: `admin@koji-auto.local` / `kojiauto-admin` (from `.env.example` and local `.env`)
- The default admin account is (re)created by `npm run db:seed` from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- Change `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, and ideally the admin email before any public deployment.
- Sessions: HMAC-signed HttpOnly cookie (12h) tied to a `sessionVersion`; changing a password, role/deactivation or resetting 2FA invalidates existing sessions. In production the cookie is `Secure`, so use HTTPS. Use `npm run dev` when testing locally over HTTP.

#### Roles and permissions

| Role | Can use |
| --- | --- |
| `admin` (Glavni administrator) | Everything: reviews, corrections, cars/variants/issues, prices/CSV, outbox, admin accounts, audit log |
| `editor` (Urednik vozila i cena) | Dashboard, cars/variants/issues, spec corrections, prices/CSV, outbox & saved-search checks |
| `moderator` (Moderator osvrta) | Dashboard, review moderation, reports |

- `/admin/profil` — change own password, enable/disable TOTP 2FA (QR + manual secret + verification code).
- `/admin/nalozi` — admin only: create accounts with roles, activate/deactivate, reset password, reset 2FA, delete accounts. You cannot deactivate/delete yourself or the last active admin.
- Login protection: 5 failed attempts lock the account for 15 minutes (stored in DB; `failedLoginAttempts`, `lockedUntil`). Unknown emails still run a dummy scrypt check to reduce timing leaks. Scrypt password hashes use a random salt per password.
- Every important admin action is written to `AuditLog` and visible at `/admin/revizija` (actor, action, entity, summary, optional JSON details).
- Reviews and real prices use **soft delete** (`deletedAt`): hidden from the app/admin lists, kept in the database and audit trail.

#### Admin areas

- **Pregled** (`/admin`) — counts, pending reviews/corrections, active saved searches, failed emails, quick links filtered by role, and privacy-friendly search analytics for the last 30 days (only filter values + result count are logged; no IPs/cookies/user ids).
- **Osvrti** (`/admin/osvrti`) — open reports, pending reviews, approved reviews; shows verified-owner badge, private email, repair info, photo, helpful vote count; approve, move back to pending, resolve reports, soft delete.
- **Ispravke** (`/admin/ispravke`) — user-submitted spec corrections with source links; approve (applies value immediately, sets `sourceUrl` + `sourceCheckedAt`) or reject. Decisions are audited.
- **Vozila** (`/admin/vozila`) — edit DEMO models/variants/issues (they stay DEMO); create real models, add/edit/delete real variants and real known issues (with source URL, source-checked date, optional mileage range).
- **Cene** (`/admin/cene`) — manual price entry, CSV wizard (upload → column mapping → preview → confirm, all-or-nothing), recent price list with dates/outdated badges/region, soft delete of real prices.
- **Obaveštenja** (`/admin/obavestenja`) — saved searches table, manual “check now” button and email outbox with statuses (`sent`, `logged`, `failed`), content preview and retry.
- **Nalozi**, **Revizija**, **Profil** — see above.

## Features

### Search, filters and ranking

#### Universal quick search (`?q=...`)

At the top of the home page there is a single dark-green search bar: type anything, in any order, in Serbian Latin (diacritics optional). Examples:

- `golf dizel 2016 do 12000`
- `pezo 308 automatik 2017 do 15k`
- `tražim auto za porodicu, karavan od 2016. godine`
- `auti 2000-2010 do 5000` / `od 2000 do 2010`
- `benzin do 150 ks`
- `gradski hibrid do 11.000 €`
- `sportski do 20k`
- `oktavija` / `gof 7` / `pasat b6` / `megan 2` / `korola 9` / `crv 2` (small typos are tolerated)

How it works (`src/lib/quick-search.ts`, pure and unit-tested):

- **Parsed into real filters**: budget (`do 12000`, `ispod 12.000 evra`, `12k`, `9,5k`, standalone amounts like `8500`), minimum year (`2016`, `od 2017`), maximum year (`do 2015`, except with a currency word such as `do 2015 evra`, which is a budget) and year ranges (`2000-2010`, `2000–2010`, `2000.-2010.`, `2000 do 2010`, `od 2000 do 2010`), max power (`do 150 ks`, `do 150ks`, `konja`), fuel (benzin/benzinac, dizel/dizelaš, hibrid, tng/lpg/plin, električni/struja/ev), gearbox (automatik/automatski, manuelni/manual), body (hečbek, sedan/limuzina, karavan/wagon, SUV/džip/terenac/krosover, monovolumen/MPV, kupe) and style (najbolji, sportski/brz, porodični, gradski, ekonomičan/štedljiv/jeftin). Serbian stop-words (`tražim`, `auto`, `auti`, `kola`, `za`, `do`, `godine`, …) are ignored.
- **Leftover text** is matched against make, model, generation, engine and aliases: VW/folksvagen, pezo → Peugeot, reno → Renault, tojota, hajundai, bmw/bmv, dacija, sitroen; oktavija → Octavia, klio → Clio, fokus → Focus, jaris → Yaris, tuson/tukson → Tucson, daster → Duster, trojka/„serija 3“ → BMW Serija 3, pasat → Passat, megan → Megane, pikaso → Xsara Picasso, korsa → Corsa, vektra → Vectra, korola → Corolla, prijus → Prius, civik → Civic, crv → CR-V; Roman numerals in generations become numbers so `golf 7`, `golf 5`, `megan 2`, `korola 9` and `crv 2` match „VII (Mk7)“, „V (Mk5)“, „II“, „IX (E120)“ and „II“; and `1.6` also matches `16`. Matching allows 1–2 character typos (Levenshtein distance).
- **Never a dead end**: if the leftover text matches no vehicle (e.g. `mercedes do 10000` or gibberish), the app retries with only the parsed filters, shows a clear notice („Nema poklapanja za …“) and still lists ranked results. If there are no parsed filters either, it falls back to all cars.
- The quick form is a plain GET form (`/?q=...#rezultati`), so it works without JavaScript and in shared links; the filter panel below is pre-filled with the parsed values so the buyer can refine them further. `q` is combined with explicit URL params (explicit `budzet`, `gorivo`, `stil`, `od`, `dogodine`, … override parsed ones). Recognised parts of the query are shown as chips under the bar, with one-click example queries (including „Auti 2000–2010“ and „Auti 2000–2010 do 4.000 €“) and native autocomplete suggestions for makes/models/engines.
- Saved searches include the leftover text (`q`) together with the parsed filters, including the year range.

#### Filter form

Home page (`/`) GET form filters (URL query params in parentheses):

- free-text quick query (`q`) — optional, parsed as described above
- style (`stil`): `best_buy`, `sporty`, `family`, `city`, `economical` (default `best_buy`)
- max budget in EUR (`budzet`), max power in hp (`maxks`)
- fuel (`gorivo`): `petrol`, `diesel`, `hybrid`, `lpg`, `electric`
- gearbox (`menjac`): `manual`, `automatic`
- body (`karoserija`): `hatchback`, `sedan`, `wagon`, `suv`, `mpv`, `coupe`
- minimum model year (`od`)
- maximum model year (`dogodine`) — e.g. 2000–2010; active years stay visible in the select even when no price snapshot exists for the exact boundary year

Hard filters are applied first. For each remaining variant, the app takes the latest price snapshot per model year, keeps years `od <= modelYear <= dogodine` whose **median** price is `<= budzet`, and selects the **newest** eligible model year. One candidate per variant is ranked. A sticky summary bar on mobile shows the result count/active style and links back to the filters.

Ranking weights live in **one file**: `src/lib/ranking-config.ts`.

| Component | Best buy | Sporty | Family (proposed) | City (proposed) | Economical (proposed) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Reliability | 30 | 25 | 20 | 20 | 25 |
| Running costs | 25 | 15 | 15 | 20 | 35 |
| Value for money | 20 | 10 | 10 | 15 | 20 |
| Owner rating | 15 | 15 | 10 | 15 | 10 |
| Safety & equipment | 10 | 0 | 25 | 15 | 10 |
| Performance | 0 | 35 | 0 | 0 | 0 |
| Comfort | 0 | 0 | 20 | 15 | 0 |

Component formulas (all parameters in `RANKING_PARAMS` in the same config file):

- **Reliability**: starts at 100, subtracts severity penalties (low 8, medium 18, high 32) plus 1 point per 50 EUR of estimated repair cost (capped at 20) for every known issue applicable to the variant (generation-wide + variant-specific).
- **Running costs**: consumption × relative fuel cost factor (petrol 1, diesel 0.9, hybrid 0.85, LPG 0.7, electric 0.25), normalised between cost proxies 3.0 (100 pts) and 8.0 (0 pts). Transparent heuristic, not live fuel prices.
- **Safety & equipment**: 60% Euro NCAP stars (0–5) + 40% equipment count (6 items saturate).
- **Performance**: 55% power-to-weight (55–160 hp/t) + 45% 0–100 km/h (14 s to 5.5 s).
- **Owner rating**: Bayesian weighted average (prior 3.5, confidence count 5). Few reviews pull toward 3.5; under 5 approved reviews the UI shows **„Malo podataka“** and reasons include the low-data caveat.
- **Comfort**: same Bayesian estimate for the comfort rating only.
- **Value for money**: benefit-per-euro relative to the **entire catalog** (`buildValueBenchmark`), not just the filtered result set. The best ratio in the catalog gets 100; scores are identical on the home list, detail page and compare page. Benefit = 20% model year (2010–2022 scale), 25% safety & equipment, 20% performance, 20% running costs, 15% reliability.

Every ranked result has two pros, two cons (with the „Malo podataka“ caveat when relevant) and up to three typical known issues sorted by severity/repair cost. Prices older than 30 days are marked **„Zastarelo“** everywhere.

### Car illustrations

Every car gets an original, license-free inline SVG illustration next to its make/model name on the ranked result cards (thumbnail with the rank badge), the detail page header, the comparison summary cards, the printable inspection report and the admin vehicle list. The silhouette follows the body type (hatchback, sedan, wagon, SUV, MPV, coupe) and colours are picked deterministically from make + model. Illustrations are stylised drawings (`src/components/CarIllustration.tsx`), **not photos of the real vehicle**; no copyrighted photos are copied or hotlinked.

### Pages

- `/` — hero, DEMO notice, filters, ranked results, **Save search & get notifications**, **Share search**, ranking explanation.
- `/automobili/[variantId]?godiste=YYYY&stil=...` — year selector, price card, score breakdown for all styles, pros/cons, spec tables, equipment, known issues (with mileage range, source, source-checked date), **price trend bar chart**, price history (region, source, date, outdated badge), **ownership cost calculator**, printable-report CTA, correction link, owner rating summary and approved reviews (verified badge, photo, repair experience, helpful votes, report form).
- `/automobili/[variantId]/osvrt` — add-review form (optional email, optional repair description/cost, optional single photo JPEG/PNG/WebP up to 3 MB, phone-friendly ratings).
- `/automobili/[variantId]/izvestaj?godiste=&stil=` — print-friendly inspection report/checklist; **Štampaj / sačuvaj kao PDF** uses the browser print dialog (no server PDF dependency).
- `/automobili/[variantId]/ispravka` — suggest a spec correction with a required source URL.
- `/poredjenje?auta=variantId:year,...&stil=...` — compare 2–3 cars side by side (localStorage selection, max 3, share button).
- `/pretrage/[token]` — manage a saved search (open current results, send test notification, delete/unsubscribe). Secret token link, `noindex`.
- `/verifikacija/uspeh|neuspeh` — result pages for email-owner verification.
- `/admin/*` — see Admin panel.
- Custom Serbian 404/error pages, skip link, loading skeleton, `prefers-reduced-motion` support, focus-visible outlines.

### Owner reviews: verification, photos, helpful votes, reports

- Optional email: private, never shown publicly. On submit:
  - a verification email is queued (dev outbox unless Resend is configured) with a one-time link `/osvrti/verifikacija/[token]`;
  - clicking it sets `verifiedOwner = true` (green **„Verifikovan vlasnik“** badge) and clears the token.
- When an admin approves a review that has an email, an approval notification email is queued.
- Single optional photo upload (JPEG/PNG/WebP, max 3 MB, validated by MIME + magic bytes) saved under `public/uploads/reviews/` and displayed after approval. `src/app/api` / server action body limit is set to 5 MB in `next.config.ts`.
- Optional structured repair experience: description + cost in EUR, shown in a highlighted block.
- **Helpful** button: anonymous voter cookie (`koji_voter`, HttpOnly, 1 year) + SHA-256 key stored in `HelpfulVote` with `@@unique([reviewId, voterKey])`; no IP addresses. Duplicate votes are rejected.
- **Report review**: reason (spam, abusive, fake info, copied text, other) + optional note → `ReviewReport`; admins see open reports at the top of `/admin/osvrti`, mark them resolved or soft-delete the review. Duplicate identical open reports are ignored.
- Reviews are unapproved by default; only approved, non-deleted reviews are passed to ranking and public pages.

### Ownership cost calculator

On the detail page: enter your annual mileage, local energy price (€/l or €/kWh), registration, insurance, annual service, tyres and an optional immediate extra cost. Shows energy cost, fixed costs, total per year, first-year total and average per month. **No invented default costs are baked in**: all money fields start empty; only annual mileage defaults to 15,000 km. Calculations run entirely in the browser and nothing is stored.

### Price trend, region

- The detail page renders an accessible CSS bar chart of median price per model year and shows region (e.g. city) when present.
- Prices have an optional `region` field (manual form, CSV column/mapping, external API contract, admin list, detail/compare tables).

### Saved searches and notifications

- On any non-empty result set: **Sačuvaj pretragu i primi obaveštenja** → enter email → a `SavedSearch` record is created with a secret token and a signature of the current result set (variant id, model year, median price). Confirmation email includes a manage link.
- `/pretrage/[token]`: view current top matches, send a test notification, delete/unsubscribe. Email displayed to verify ownership; `noindex`.
- When prices change (manual price save/delete, CSV import, external API import) or when `runSavedSearchCheck()` runs, each active search is re-evaluated. If new cars appear, prices change, or a car disappears from results, a notification email is queued listing new/changed entries and the manage link. Signatures and timestamps are updated.
- Admin `/admin/obavestenja` shows searches and the email outbox; “Proveri sačuvane pretrage sada” triggers a check manually.

### Email outbox

- All email goes through `EmailOutbox` (`src/lib/email.ts`).
- If `RESEND_API_KEY` + `EMAIL_FROM` are set, mail is sent via Resend's HTTP API (`status = sent`); failures are stored with `error` and `status = failed`, retryable from admin.
- Without those env vars, messages are stored with `status = logged` (development outbox) and logged to the server console — every flow is fully testable locally. The outbox page clearly shows whether Resend is connected.

### Prices: manual entry, CSV wizard, PriceSource, permitted API

- No scraping: prices are never taken from `polovniautomobili.com` or any site that forbids it.
- Manual entry and CSV/API imports write real prices (`isDemo: false`) and require `source`, `sourceUrl`, valid date (not future). Deleted real prices are soft-deleted.
- **CSV wizard** (`/admin/cene`): choose file → automatically map columns with matching names or map manually via dropdowns → preview first 5 rows → confirm. Comma or semicolon delimiter, quoted fields, BOM. Max 500 rows / 512 KB. All-or-nothing: any error means nothing is written; up to 25 errors are listed with row numbers and field names.
- Required columns: `variantId,modelYear,minEur,medianEur,maxEur,adsCount,source,sourceUrl,date`; optional `region`. Numbers must not contain thousand separators (use `12500`, not `12.500`).
- **Price loading abstraction**: `PriceSource` in `src/lib/price-source.ts` (`loadPrices(query?) → PriceSnapshot[]`). All app prices (home, detail, compare, saved searches) are loaded through it. `DatabasePriceSource` reads non-deleted snapshots from manual/CSV/API imports. A future read-only permitted API source can implement `PriceSource` and be combined in `src/lib/price-source.ts`.
- Multiple snapshots for the same variant + model year are allowed (history); ranking/detail use the latest by `date` (then `createdAt`).

### Cron and external permitted API

Set a strong `CRON_SECRET` and call from any scheduler with header `Authorization: Bearer <CRON_SECRET>` (or `?secret=...`):

- `GET|POST /api/cron/notifications` — re-runs all active saved searches and queues notification emails. Returns `{ ok: true, checked, notified }`.
- `GET|POST /api/cron/prices` — if `PRICE_API_URL` is configured, fetches prices from a **permitted** price API and imports them after full validation (same rules as CSV, all-or-nothing, max 500 rows). Optional `PRICE_API_TOKEN` is sent as `Authorization: Bearer ...`. Expected response: JSON array or `{ "prices": [...] }` where each item has `variantId, modelYear, minEur, medianEur, maxEur, adsCount, source, sourceUrl, region?, date: "YYYY-MM-DD"`. Successful import is audited, triggers saved-search checks and is soft-deletable in admin. If env vars are missing the routes return 503; invalid imports return 422 with errors.

### Backup

- SQLite: `npm run db:backup` copies the database file referenced by `DATABASE_URL` into `backups/koji-auto-<timestamp>.db` (the folder is gitignored). Back up `public/uploads/` and `.env` separately.
- PostgreSQL: use `pg_dump` in your deployment environment (the script refuses non-`file:` URLs with a hint).

### Docker

`Dockerfile`, `.dockerignore`, and `docker-compose.yml` are included.

```bash
docker compose up --build -d
docker compose exec app npx prisma db seed   # optional: load DEMO data (WIPES data in the volume)
```

- The app listens on `http://localhost:3000`; `docker compose` sets `DATABASE_URL=file:/app/data/koji.db`, with named volumes for the SQLite DB and `public/uploads`.
- **Change `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, and `ADMIN_EMAIL` in `docker-compose.yml` before exposing it.** Optional env vars (Resend, CRON_SECRET, PRICE_API_URL/TOKEN) are commented in the compose file.
- Migrations run automatically on container start (`prisma migrate deploy`).

## DEMO data — important

**Nothing in the seed data is a real fact.** Car model names are real, but every specification, price, known issue and review text is invented for development. Never present seed data as real information to buyers. Never invent real specs, prices, failures or reviews.

- Every seeded content row has `isDemo: true` (models, variants, issues, prices, reviews). Source URLs use reserved non-resolving `https://example.invalid/demo/koji-auto/...`; demo review authors start with `DEMO — `; demo price sources start with `DEMO — ručni unos`; UI labels DEMO sources without linking them.
- 3 seeded prices are 37–61 days old at seed time, the rest 2–8 days old, so the 30-day outdated rule is visible.
- ADMIN users are **not** DEMO content: `db:seed` resets all data tables, recreates the default admin from env (`ADMIN_EMAIL`/`ADMIN_PASSWORD`, role admin, 2FA off, lock cleared), clears saved searches, outbox, audit log and search analytics.
- DEMO and real data do not mix in admin: edits to DEMO models/variants/issues keep the DEMO flag; DEMO variants cannot be deleted or extended; new cars/variants/issues/prices are real (`isDemo: false`). An approved spec correction on a DEMO variant updates the value and source/date but the variant keeps the DEMO badge (conservative labeling). User reviews on DEMO variants are real, unapproved, and never carry the DEMO badge.
- `npm run db:seed` / `db:reset` destroy all data. Never run them against a database with real data you want to keep. Replace the DEMO database before launch.

Seeded DEMO dataset: **25 models, 49 variants, 147 price snapshots, 75 known issues, 241 reviews (238 approved, 3 pending)**.

- **Modern (10 models, 20 variants):** Volkswagen Golf VII, Škoda Octavia III, Renault Clio IV, Peugeot 308 II, Ford Focus III, Opel Astra K, Toyota Yaris III, Hyundai Tucson III, BMW Serija 3 F30, Dacia Duster I.
- **2000–2010 (15 models, 29 variants):** Volkswagen Golf V, Volkswagen Passat B6, Volkswagen Polo IV, Škoda Octavia II, Renault Megane II, Renault Clio II, Peugeot 307, Citroen Xsara Picasso, Ford Mondeo III, Opel Corsa C, Opel Vectra C, Toyota Corolla IX, Toyota Prius II, Honda Civic VIII, Honda CR-V II. Every specification, approximate price in EUR, known issue and review for this period is an invented **DEMO** example — the prices are not real market estimates.

## Data model (summary)

- `CarModel`: make, model, generation, productionFrom/To, isDemo, sourceUrl, sourceCheckedAt.
- `Variant`: belongs to CarModel; engine, fuel, hp, gearbox, body, weightKg, zeroTo100Sec, consumptionL100km, safetyRating, equipment, isDemo, sourceUrl, sourceCheckedAt.
- `KnownIssue`: belongs to CarModel + optional Variant; title, description, severity, estimatedRepairCostEur, mileageRange, sourceUrl, sourceCheckedAt, isDemo.
- `Review`: belongs to Variant; author, 5 ratings (1–5, 5 = best; runningCosts 5 = lowest costs), text, mileage, monthsOwned, approved, isDemo, private email, verifiedOwner, verificationToken, repairDescription, repairCostEur, photoPath, deletedAt (soft delete), helpfulVotes, reports.
- `HelpfulVote`: reviewId, anonymous voterKey, unique `[reviewId, voterKey]`.
- `ReviewReport`: reviewId, reason, note, resolved, createdAt.
- `Price`: variantId, modelYear, min/median/max EUR, adsCount, source, sourceUrl, region, date, isDemo, deletedAt (soft delete).
- `AdminUser`: unique email, name, scrypt passwordHash, role (`admin|editor|moderator`), totpSecret/totpEnabled, active, failedLoginAttempts, lockedUntil, lastLoginAt, sessionVersion.
- `AuditLog`: actorId/actorEmail, action, entityType, entityId, summary, details JSON, createdAt.
- `SavedSearch`: email, canonical query, unique token, lastResultSignature/Count, lastCheckedAt, lastNotifiedAt, unsubscribedAt.
- `EmailOutbox`: to, subject, text, kind, status, error, attempts, sentAt.
- `SpecCorrection`: variantId, field, currentValue, proposedValue, sourceUrl, note, email, status, reviewedAt/By.
- `SearchLog`: style, optional filters, resultCount, createdAt (no personal identifiers).

Zod schemas in `src/lib/validation.ts` enforce: non-DEMO CarModel/Variant/Price require a source URL; KnownIssue source URL always required; ratings 1–5; price ranges min ≤ median ≤ max; model years; email format; spec-correction fields; admin password min 8 chars; report reasons.

## Project structure

```text
prisma/
  schema.prisma, migrations/, demo-data.ts, demo-data-classic.ts, seed.ts
prisma.config.ts
e2e/app.spec.ts                  # Playwright E2E (home, detail/report/correction, admin flow)
playwright.config.ts             # starts isolated E2E DB on port 3100
scripts/backup-db.mjs
Dockerfile, docker-compose.yml, .dockerignore
.github/workflows/ci.yml         # typecheck, unit tests, build, Playwright on Node 24
src/
  actions/                       # auth, reviews, review-feedback, corrections, saved-searches,
                                 # admin-reviews, admin-cars, admin-prices, admin-corrections,
                                 # admin-users, admin-ops
  app/
    page.tsx                     # home + filters + results + saved search + analytics logging
    automobili/[variantId]/...   # detail, osvrt, izvestaj (report), ispravka
    poredjenje/, pretrage/, verifikacija/, osvrti/verifikacija/[token] (route)
    admin/prijava, admin/(panel)/... (dashboard, osvrti, ispravke, vozila, cene, obavestenja, nalozi, revizija, profil)
    api/cron/notifications, api/cron/prices
    layout.tsx, globals.css, loading.tsx, not-found.tsx, error.tsx, icon.svg
  components/
    admin/ (AdminNav, LoginForm, CarModelForm, VariantForm, KnownIssueForm, PriceForm,
            CsvImportWizard, ProfileForms, AdminUserCreateForm)
    compare/, form/, Home/Detail components (QuickSearchBar, SearchFilters, RankedCarCard, CarIllustration, SaveSearchForm,
            ShareButton, OwnershipCalculator, PriceTrendChart, ReviewForm, HelpfulButton,
            ReportReviewForm, SpecCorrectionForm, PrintButton, Badges, SiteHeader/Footer, ...)
  lib/
    domain.ts, labels.ts, format.ts, validation.ts, ranking-config.ts, ranking.ts,
    search-filters.ts, quick-search.ts, price-source.ts, external-price-api.ts, cars.ts, checklist.ts,
    spec-corrections.ts, saved-searches.ts, email.ts, audit.ts, auth-token.ts, auth.ts,
    permissions.ts, forms.ts, action-state.ts, use-reset-key.ts, csv.ts, price-csv.ts,
    compare-storage.ts, prisma.ts, *.test.ts
```

## Tests

```bash
npm run typecheck
npm test              # 95 unit tests in 10 files
npx playwright install chromium
npm run test:e2e      # 6 serial E2E tests against isolated prisma/e2e.db on port 3100
npm run build
```

Unit tests cover filtering (hard filters, median budget, newest affordable year, latest snapshot, `minYear`/`maxYear` ranges), outdated boundary, all five ranking styles, weighted scores, Bayesian owner rating (few vs many reviews in every style), global value benchmark consistency, reasons/typical issues, URL filter parsing (including `dogodine` and invalid values), **universal quick search** (Serbian synonyms, budget/year/power parsing, year ranges like `2000-2010` / `2000 do 2010`, `do 2015` as max year vs `do 2015 evra` as budget, aliases like pezo/oktavija/golf 5/golf 7/16/pasat/pikaso/korola/crv 2, typos, no-match fallback, `q` + explicit param precedence), Zod rules (including review extras, reports, corrections, admin users), DEMO dataset invariants (including the 15 models from 2000–2010), CSV parsing and mapping/all-or-nothing validation, scrypt password hashing, session token payload/expiry/tampering, TOTP RFC 6238 vector and clock window, spec-correction validation, checklist generation.

Playwright E2E covers:
1. Home filters + ranking + DEMO badges + date + illustration + empty state, plus quick search (`golf dizel 2016 do 12000` fills filters and finds the car), year-range quick search (`2000-2010` prefills both year selects, returns 29 models and shows an illustration) and unmatched-text fallback notice (`mercedes do 10000`).
2. Detail page + ownership calculator + printable report/checklist + public spec-correction submission.
3. Admin login, approving the correction, moderating a pending review, CSV wizard with custom column mapping and validation error, outbox/nalozi/revizija pages, profile and logout.
4. TOTP 2FA: setup QR/secret, code verification, login rejected without code, login with code, disable with password.
5. Saved search: save from results, confirmation + test email in outbox, manage page, cron auth (401 without secret / 200 with secret).
6. Owner review: optional email → verification link from outbox → verified-owner badge, photo upload + repair info, admin approval, helpful vote, report submission and admin resolution.

E2E uses its own SQLite database (`prisma/e2e.db`) and env (`ADMIN_PASSWORD=e2e-admin-lozinka`, etc.) configured in `playwright.config.ts`; it never touches `prisma/dev.db`.

## Moving to PostgreSQL

The schema uses portable Prisma types (`String`, `Int`, `Float`, `Boolean`, `DateTime`). To switch:

1. In `prisma/schema.prisma`, change `provider = "sqlite"` to `"postgresql"`.
2. Set `DATABASE_URL` in `.env` to your PostgreSQL URL.
3. Replace the SQLite adapter:
   ```bash
   npm uninstall @prisma/adapter-better-sqlite3
   npm install @prisma/adapter-pg
   ```
   In `src/lib/prisma.ts`, replace `PrismaBetterSqlite3` with `PrismaPg`. Both the app and seed/actions use this module.
4. Generate a fresh baseline migration (`npx prisma migrate dev --name init_postgres`). The existing SQLite migrations are SQLite-specific; start a new migration history for PostgreSQL.
5. On an existing PostgreSQL deployment, set `PRICE_API_URL`/cron via your scheduler, `RESEND_API_KEY` for email, and use `pg_dump` for backups instead of `npm run db:backup`.

## Notes / known limitations

- `npm audit` reports an advisory in `effect`, pulled in only by Prisma's CLI configuration (`@prisma/config`, dev dependency); no fixed release in Prisma 7.10.1 yet, not part of the runtime bundle.
- Email delivery needs a Resend account/domain; without it, all emails stay in the dev outbox (`logged`). There is no background worker; notification checks run after price changes, on the admin button, or via the cron endpoints.
- External price API connector is generic by design: only point `PRICE_API_URL` at a source that explicitly permits automated access. No scraping is implemented.
- 2FA is TOTP without printable recovery codes; another admin can reset a user's 2FA from `/admin/nalozi`. Keep at least two active admin accounts for recovery.
- Ownership cost calculator values are user-entered estimates, not official prices. `value for money` and other heuristic scores are relative/transparent and configurable in `ranking-config.ts`.
- Car images are original stylised SVG illustrations generated from body type + make/model, not photos of the real vehicles. DEMO specifications and approximate prices for the 2000–2010 period are invented examples and must not be used as real market information.
- SQLite is the default local/demo database; PostgreSQL migration steps above are documented and not executed against a live Postgres instance in this repo. `Dockerfile`/`docker-compose.yml` are provided for SQLite + volume deployment; build them in an environment with a running Docker daemon (the Docker daemon was not running in the development environment, so the image build was not executed there).
