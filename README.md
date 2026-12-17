# KojiAuto

Web app that helps used-car buyers in Serbia choose a car. All user-facing text is in Serbian (Latin script), prices are in EUR, and the layout is mobile-first.

All five phases are implemented: database + DEMO data, filtering and ranking, public pages with comparison, user reviews with admin moderation, and manual/CSV price management.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 |
| Language | TypeScript 5.9, `strict: true` |
| Database | Prisma 7 + SQLite (`better-sqlite3` driver adapter) |
| Styling | Tailwind CSS 4 |
| Validation | Zod 4 |
| Tests | Vitest 5 |

## Requirements

- Node.js 22.12+ (Node 24 recommended; verified on Node 24.18)
- npm

## Run locally

```bash
npm install          # installs dependencies and runs `prisma generate`
npm run db:setup     # applies the migration and loads the DEMO dataset
npm run dev          # http://localhost:3000
```

`.env` is already included locally with `DATABASE_URL="file:./prisma/dev.db"` and development admin credentials. On a fresh clone, copy `.env.example` to `.env` first.

### Admin panel

- URL: `http://localhost:3000/admin/prijava` (also linked as „Administracija“ in the footer)
- Development password: `kojiauto-admin` (from `.env.example` / local `.env`)
- Session: signed HttpOnly cookie, valid for 12 hours
- Change `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` before any public deployment. In production (`NODE_ENV=production`) the cookie is marked `Secure`, so serve the app over HTTPS. Use `npm run dev` when testing the admin panel locally over HTTP.

Admin features:

- **Pregled** — counts, outdated prices, pending reviews and quick links.
- **Osvrti** — approve pending reviews, move approved reviews back to pending, or delete them.
- **Vozila** — edit DEMO models/variants (they stay marked DEMO), create a new real model with a required source URL, add/edit/delete real variants, and add/delete real known issues (with a required source URL, either generation-wide or for one variant).
- **Cene** — enter a price snapshot manually or import CSV; list recent prices with dates/outdated badges; delete real (non-DEMO) prices.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Next.js dev server |
| `npm run build` / `npm start` | Production build / start |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm test` / `npm run test:watch` | Run Vitest once / in watch mode |
| `npm run db:setup` | Apply migrations and seed DEMO data (fresh setup) |
| `npm run db:migrate` | Create/apply a migration in development |
| `npm run db:seed` | **Reset all tables** and load DEMO data |
| `npm run db:reset` | Reset migrations and re-seed the database |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:generate` | Regenerate the Prisma client into `src/generated/prisma` |

## Features

### Search, filters and ranking

The home page (`/`) shows a GET form with these filters (URL query params in parentheses):

- style (`stil`): `best_buy`, `sporty`, `family`, `city`, `economical` — default `best_buy`
- max budget in EUR (`budzet`)
- max power in hp (`maxks`)
- fuel (`gorivo`): `petrol`, `diesel`, `hybrid`, `lpg`, `electric`
- gearbox (`menjac`): `manual`, `automatic`
- body (`karoserija`): `hatchback`, `sedan`, `wagon`, `suv`, `mpv`, `coupe`
- minimum model year (`od`)

Hard filters are applied first. For every remaining variant, the app takes the latest price snapshot per model year, keeps years `>= od` whose **median** price is `<= budzet`, and selects the **newest** eligible model year. One candidate per variant is then ranked.

Ranking weights live in one file: `src/lib/ranking-config.ts`.

| Component | Best buy | Sporty | Family (proposed) | City (proposed) | Economical (proposed) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Reliability | 30 | 25 | 20 | 20 | 25 |
| Running costs | 25 | 15 | 15 | 20 | 35 |
| Value for money | 20 | 10 | 10 | 15 | 20 |
| Owner rating | 15 | 15 | 10 | 15 | 10 |
| Safety & equipment | 10 | 0 | 25 | 15 | 10 |
| Performance | 0 | 35 | 0 | 0 | 0 |
| Comfort | 0 | 0 | 20 | 15 | 0 |

How the 0–100 components are computed (all thresholds are in `RANKING_PARAMS` in the same config file):

- **Reliability**: starts at 100 and subtracts severity penalties (low 8, medium 18, high 32) plus 1 point per 50 EUR of estimated repair cost (capped at 20) for every known issue that applies to the variant (generation-wide + variant-specific).
- **Running costs**: consumption × relative fuel cost factor (petrol 1, diesel 0.9, hybrid 0.85, LPG 0.7, electric 0.25), normalised between cost proxies 3.0 (100 points) and 8.0 (0 points). This is a transparent heuristic, not live fuel prices.
- **Safety & equipment**: 60% Euro NCAP stars (0–5) + 40% equipment count (6 equipment items saturate the score).
- **Performance**: 55% power-to-weight (55 to 160 hp/t) + 45% 0–100 km/h (14 s to 5.5 s).
- **Owner rating**: Bayesian weighted average on the 1–5 scale — prior 3.5, confidence count 5. With few reviews the score is pulled toward 3.5, so a car with a couple of perfect reviews does not beat a car with many good reviews. Below 5 approved reviews the UI shows **„Malo podataka“**.
- **Comfort**: the same Bayesian estimate applied to the comfort rating only.
- **Value for money**: benefit-per-euro relative to the other cars in the current result set (or comparison set). Benefit = 20% model year (2010–2022 scale), 25% safety & equipment, 20% performance, 20% running costs, 15% reliability. The best ratio gets 100; others scale proportionally.

Every ranked result carries reasons generated from the selected style's weighted contributions: **two pros**, **two cons** (including the „Malo podataka“ caveat when reviews are scarce) and up to three **typical known issues** sorted by severity and repair cost. On the detail page, value for money is relative to the car itself, which is explained in the UI.

Price snapshots older than 30 days are marked **„Zastarelo“** on result cards, the detail page, the compare page and in the admin list. Every displayed price shows its date.

### Pages

- `/` — hero, DEMO notice, filters, ranked results, ranking explanation.
- `/automobili/[variantId]?godiste=YYYY&stil=...` — detail page: year selector, price card, score breakdown for every style, pros/cons, specs, equipment, known issues with sources, price history with dates/outdated badges, owner rating summary and approved reviews.
- `/automobili/[variantId]/osvrt` — add-review form for a specific variant.
- `/poredjenje?auta=variantId:year,variantId:year&stil=...` — side-by-side comparison of 2–3 cars. Select cars with „Dodaj u poređenje“ on result cards/detail pages (stored in `localStorage`, max 3); a floating bar links here.
- `/admin/prijava` and `/admin/*` — password-protected admin panel.
- Custom Serbian 404 and error pages.

### Reviews

- Users submit `author`, five 1–5 ratings, text (min. 20 chars), mileage and months owned.
- New reviews are always stored as real content (`isDemo: false`) with `approved: false` and are invisible publicly until an admin approves them.
- Only approved reviews are passed to ranking and shown on the detail page. Demo pending reviews stay labeled `DEMO — ...`.
- Review text must be original; the form warns against copying text from other websites.

### Prices: manual entry, CSV, PriceSource

- No scraping: prices are never taken from `polovniautomobili.com` or any site that forbids it.
- Manual entry and CSV import both write real prices (`isDemo: false`) and require `source` + `sourceUrl`. The date cannot be in the future.
- CSV format: header row required, comma or semicolon delimiter, max 500 rows / 512 KB. All-or-nothing: if any row is invalid, nothing is imported and all row errors are shown.

```csv
variantId,modelYear,minEur,medianEur,maxEur,adsCount,source,sourceUrl,date
```

| Column | Rule |
| --- | --- |
| `variantId` | Variant ID shown on the admin vehicle edit page and on `/admin/cene` |
| `modelYear` | Integer between the model's `productionFrom` and `productionTo` |
| `minEur`, `medianEur`, `maxEur` | Integer EUR, `min <= median <= max` |
| `adsCount` | Integer >= 0 |
| `source` | Source name shown with the price |
| `sourceUrl` | Required http(s) URL |
| `date` | `YYYY-MM-DD`, not in the future |

- **Price loading abstraction**: `PriceSource` in `src/lib/price-source.ts` (`loadPrices(query?) -> PriceSnapshot[]`). All prices used by the app are loaded through it. `DatabasePriceSource` reads snapshots stored via manual entry and CSV import. To add a permitted API later, implement `PriceSource` for that API and combine it with the database source in `src/lib/price-source.ts`; filtering, ranking and pages do not need to change. Only use an API that explicitly permits this use.
- Multiple snapshots for the same variant + model year are allowed (price history). Ranking and detail pages use the latest snapshot by `date` (then `createdAt`).

## DEMO data — important

**Nothing in the seed data is a real fact.** Car model names are real, but every specification, price, known issue and review text is invented for development. Never present the seed data as real information to buyers. Never invent real specs, prices, failures or reviews.

The DEMO label is enforced in the data:

- Every seeded row has `isDemo: true` (models, variants, issues, prices, reviews).
- Source URLs point to the reserved, non-resolving domain `https://example.invalid/demo/koji-auto/...` and the UI labels them as DEMO instead of linking.
- Review authors start with `DEMO — `; texts are original, written for this project.
- Price sources start with `DEMO — ručni unos`.
- The home page, cards, detail/compare pages and admin panel show DEMO badges and notices.
- Three seeded prices are 37–61 days old at seed time and the rest 2–8 days old, so the 30-day outdated rule is visible in the DEMO set.
- DEMO and real data never mix through the admin UI: edits to DEMO models/variants/issues keep the DEMO flag, DEMO variants/issues cannot be deleted and DEMO models cannot be enlarged with real variants or real known issues, while new cars/prices/reviews/known issues are always real (`isDemo: false`).

`npm run db:seed` deletes all rows before inserting the DEMO data. Do not run it against a database with real data you want to keep. Replace the DEMO database with a clean production database before launch.

### Seeded DEMO dataset

10 car models, 20 variants, 60 price snapshots, 30 known issues, 75 reviews (72 approved, 3 pending moderation). Models: Volkswagen Golf VII, Škoda Octavia III, Renault Clio IV, Peugeot 308 II, Ford Focus III, Opel Astra K, Toyota Yaris III, Hyundai Tucson III, BMW Serija 3 F30, Dacia Duster I.

## Data model

| Model | Key fields |
| --- | --- |
| `CarModel` | `make`, `model`, `generation`, `productionFrom`, `productionTo`, `isDemo`, `sourceUrl` |
| `Variant` | belongs to `CarModel`; `engine`, `fuel`, `hp`, `gearbox`, `body`, `weightKg`, `zeroTo100Sec`, `consumptionL100km`, `safetyRating` (Euro NCAP 0–5), `equipment`, `isDemo`, `sourceUrl` |
| `KnownIssue` | belongs to `CarModel` and optionally to a specific `Variant`; `title`, `description`, `severity`, `estimatedRepairCostEur`, required `sourceUrl`, `isDemo` |
| `Review` | belongs to `Variant`; `author`, five 1–5 ratings (`reliability`, `runningCosts`, `comfort`, `performance`, `partsAvailability`), `text`, `mileage`, `monthsOwned`, `approved`, `isDemo` |
| `Price` | belongs to `Variant`; `modelYear`, `minEur`, `medianEur`, `maxEur`, `adsCount`, `source`, optional `sourceUrl`, `date`, `isDemo` |

Rules enforced by Zod (`src/lib/validation.ts`):

- Any non-DEMO `CarModel`, `Variant` or `Price` must have a source URL; `KnownIssue.sourceUrl` is always required.
- Ratings are integers 1–5 (5 = best; for running costs, 5 = lowest costs).
- Price ranges must satisfy `min <= median <= max`; production years and price model years are validated.
- Stored codes are language-neutral strings (`petrol`, `diesel`, `manual`, `automatic`, `hatchback`, `wagon`, `low`, ...); Serbian labels live in `src/lib/labels.ts`.
- `equipment` is a semicolon-separated list (`"Klima uređaj; Tempomat; ..."`).

## Project structure

```text
prisma/
  schema.prisma            # data model (SQLite datasource, portable Prisma types)
  migrations/              # initial migration
  demo-data.ts             # fictional DEMO dataset + builders/validators
  seed.ts                  # resets tables and inserts the validated DEMO data
prisma.config.ts           # Prisma 7 config (schema, migrations, seed, datasource URL)
src/
  actions/                 # Server Actions: auth, reviews, admin reviews/cars/prices
  app/
    page.tsx               # home: filters + ranked results + ranking explanation
    automobili/[variantId]/page.tsx        # detail
    automobili/[variantId]/osvrt/page.tsx  # add review
    poredjenje/page.tsx    # compare 2-3 cars
    admin/prijava/page.tsx # admin login
    admin/(panel)/...      # guarded admin: dashboard, reviews, cars, prices
    layout.tsx, globals.css, icon.svg, not-found.tsx, error.tsx
  components/
    admin/                 # admin nav, login, car/variant/price/CSV forms
    compare/               # localStorage compare bar/toggle/remove
    form/                  # accessible field, select, textarea, submit, messages
    SearchFilters.tsx, RankedCarCard.tsx, ReviewForm.tsx, SiteHeader/Footer, ...
  lib/
    domain.ts              # canonical codes, rating keys, thresholds
    labels.ts              # Serbian labels
    format.ts              # EUR/number/date/equipment/plural formatting
    validation.ts          # Zod input schemas and types
    ranking-config.ts      # ALL ranking weights and parameters
    ranking.ts             # pure filtering, scoring, reasons, outdated/latest price logic
    search-filters.ts      # URL query parsing
    price-source.ts        # PriceSource interface + DatabasePriceSource
    cars.ts                # catalog loader (approved reviews + prices via PriceSource)
    forms.ts, action-state.ts, use-reset-key.ts, auth-token.ts, auth.ts
    csv.ts, price-csv.ts, compare-storage.ts, prisma.ts
    *.test.ts              # unit tests
```

## Tests

```bash
npm test
```

61 tests in 7 files cover:

- filtering (hp, fuel, gearbox, body, min year, budget median, newest affordable year, latest snapshot per year),
- 30-day outdated boundary, newest price snapshot selection,
- all five ranking styles, weight sums, exact weighted-score calculation for best buy and sporty, value-for-money normalisation,
- Bayesian weighted owner rating: few perfect reviews lose to many good reviews in every style; „Malo podataka“ below 5 reviews,
- reasons: pros/cons/typical issues and severity ordering,
- URL filter parsing, Zod validation rules, DEMO dataset invariants,
- CSV parser and all-or-nothing price import validation,
- admin password/session token signing, tamper detection and expiry.

## Moving to PostgreSQL

The schema uses only portable Prisma types (`String`, `Int`, `Float`, `Boolean`, `DateTime`); there are no SQLite-specific columns or enums. To switch:

1. In `prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`.
2. Point `DATABASE_URL` in `.env` to your PostgreSQL database.
3. Replace the SQLite adapter with the PostgreSQL one:
   ```bash
   npm uninstall @prisma/adapter-better-sqlite3
   npm install @prisma/adapter-pg
   ```
   In `src/lib/prisma.ts`, replace `PrismaBetterSqlite3` with `PrismaPg` (passing the connection string). Both the app and seed/actions use this module, so this is the only adapter change. Adjust `prisma.config.ts` if your connection string needs SSL options.
4. Generate a fresh PostgreSQL baseline migration (`npx prisma migrate dev --name init_postgres`) and run `npm run db:seed` only if you still want DEMO data.

## Notes

- `npm audit` currently reports an advisory in `effect`, pulled in only by Prisma's CLI configuration package (`@prisma/config`). It is a development-time dependency with no fixed release in Prisma 7.10.1 yet and is not part of the app's runtime bundle.
- The admin panel has a single shared password and no user accounts, audit log or rate limiting; it is intended for a small internal admin team. Put it behind HTTPS and a strong password before deploying.
- All admin Server Actions re-check the admin session independently of the guarded layout.
