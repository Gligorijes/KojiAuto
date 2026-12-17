# KojiAuto

Web app that helps used-car buyers in Serbia choose a car. All user-facing text is in Serbian (Latin script) and prices are in EUR.

> **Status: Phase 1 of 5 complete** — project setup, database schema and fictional DEMO data for 10 car models. Filtering and ranking, pages, reviews/admin and CSV price import are built in later phases.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 |
| Language | TypeScript 5.9, `strict: true` |
| Database | Prisma 7 + SQLite (`better-sqlite3` driver adapter) |
| Styling | Tailwind CSS 4, mobile-first |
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

`.env` is already included locally with `DATABASE_URL="file:./prisma/dev.db"`. On a fresh clone, copy `.env.example` to `.env` before running the database scripts.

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

## What Phase 1 includes

- Next.js + TypeScript strict, Tailwind, Prisma 7 + SQLite, Zod and Vitest configured.
- Prisma schema with `CarModel`, `Variant`, `KnownIssue`, `Review` and `Price` plus an initial migration.
- Fictional **DEMO** dataset for 10 models (20 variants, 60 price snapshots, 30 known issues, 75 reviews — 72 approved and 3 waiting for moderation).
- A mobile-first landing page at `/` showing the DEMO disclaimer, database counts and every DEMO model with its variants and median prices per model year.
- Zod input schemas for every entity. Real (non-DEMO) records are rejected if they lack a source URL.
- Vitest tests covering the DEMO dataset invariants and the Zod validation rules.

## DEMO data — important

**Nothing in the seed data is a real fact.** Car model names are real, but every specification, price, known issue and review text is invented for development. Never present the seed data as real information to buyers.

The DEMO label is enforced in the data itself:

- Every seeded row has `isDemo: true` (models, variants, issues, prices, reviews).
- Source URLs point to the reserved, non-resolving domain `https://example.invalid/demo/koji-auto/...`.
- Review authors start with `DEMO — ` and review texts are original, written for this project.
- Price sources start with `DEMO — ručni unos`.
- The landing page shows a DEMO banner, a DEMO badge on every card, and a notice that none of it is a real offer.
- Three seeded prices are 37–61 days old at seed time and the rest are 2–8 days old, so the 30-day "outdated price" rule can be tested later.

`npm run db:seed` deletes all rows before inserting the DEMO data. Do not run it against a database containing real data you want to keep.

## Data model

| Model | Key fields |
| --- | --- |
| `CarModel` | `make`, `model`, `generation`, `productionFrom`, `productionTo`, `isDemo`, `sourceUrl` |
| `Variant` | belongs to `CarModel`; `engine`, `fuel`, `hp`, `gearbox`, `body`, `weightKg`, `zeroTo100Sec`, `consumptionL100km`, `safetyRating` (Euro NCAP 0–5), `equipment`, `isDemo`, `sourceUrl` |
| `KnownIssue` | belongs to `CarModel` and optionally to a specific `Variant`; `title`, `description`, `severity`, `estimatedRepairCostEur`, required `sourceUrl`, `isDemo` |
| `Review` | belongs to `Variant`; `author`, five 1–5 ratings (`reliability`, `runningCosts`, `comfort`, `performance`, `partsAvailability`), `text`, `mileage`, `monthsOwned`, `approved`, `isDemo` |
| `Price` | belongs to `Variant`; `modelYear`, `minEur`, `medianEur`, `maxEur`, `adsCount`, `source`, optional `sourceUrl`, `date`, `isDemo` |

Notes:

- Filter codes are stored as language-neutral strings (`petrol`, `diesel`, `hybrid`, `lpg`, `electric`; `manual`, `automatic`; `hatchback`, `sedan`, `wagon`, `suv`, `mpv`, `coupe`; `low`, `medium`, `high`). Zod validates them, and Serbian labels live in `src/lib/labels.ts`.
- All ratings use 1–5 where 5 is best. For `runningCosts`, 5 means the lowest running costs.
- `equipment` is a semicolon-separated list (`"Klima uređaj; Tempomat; ..."`), parsed with helpers in `src/lib/format.ts`.
- Known issues can target one variant (engine/gearbox specific) or the whole generation when `variantId` is `null`.
- Price rows are snapshots. If several rows exist for the same variant and model year, later phases use the most recent one.

## Project structure

```text
prisma/
  schema.prisma            # data model (SQLite datasource, no SQLite-specific types)
  migrations/              # initial migration
  demo-data.ts             # fictional DEMO dataset + builders/validators
  seed.ts                  # resets tables and inserts the validated DEMO data
prisma.config.ts           # Prisma 7 config (schema, migrations, seed, datasource URL)
src/
  app/
    layout.tsx             # Serbian metadata, lang="sr-Latn"
    page.tsx               # Phase 1 DEMO landing page
    globals.css            # Tailwind 4 theme and base styles
    icon.svg
  lib/
    domain.ts              # canonical codes and shared constants
    labels.ts              # Serbian labels for codes
    format.ts              # EUR/number/date/equipment formatting
    validation.ts          # Zod input schemas and types
    prisma.ts              # single PrismaClient instance with driver adapter
    demo-data.test.ts      # DEMO dataset invariants
    validation.test.ts     # Zod rule tests
```

## Moving to PostgreSQL

The schema uses only portable Prisma types (`String`, `Int`, `Float`, `Boolean`, `DateTime`); there are no SQLite-specific columns or enums. To switch:

1. In `prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`.
2. Point `DATABASE_URL` in `.env` to your PostgreSQL database.
3. Replace the SQLite adapter with the PostgreSQL one:
   ```bash
   npm uninstall @prisma/adapter-better-sqlite3
   npm install @prisma/adapter-pg
   ```
   In `src/lib/prisma.ts`, replace `PrismaBetterSqlite3` with `PrismaPg` (passing the connection string). Both the app and `prisma/seed.ts` use this module, so this is the only adapter change.
4. Generate a fresh PostgreSQL baseline migration (`npx prisma migrate dev --name init_postgres`) and run `npm run db:seed`.

## Tests

```bash
npm test
```

Phase 1 tests check that the DEMO dataset has the expected counts, unique keys, valid price ranges and production years, ratings within 1–5, at least one outdated price, and at least one variant with fewer than five approved reviews. They also check that Zod rejects real records without a source URL and inconsistent price ranges. Filtering and ranking tests are added in Phase 2.

## Roadmap

- [x] **Phase 1** — project setup, database schema, DEMO data for 10 cars
- [ ] **Phase 2** — hard filters and ranking logic for five buyer styles, with tests
- [ ] **Phase 3** — home with filters, ranked results, detail page and compare 2–3 cars
- [ ] **Phase 4** — user reviews and password-protected admin moderation
- [ ] **Phase 5** — manual price entry, CSV import and `PriceSource` abstraction

## Notes

- Prices are never scraped from `polovniautomobili.com` or any site that forbids it. Price data comes from manual entry and CSV import, behind a `PriceSource` interface so a permitted API can be added later.
- `npm audit` currently reports an advisory in `effect`, pulled in only by Prisma's CLI configuration package (`@prisma/config`). It is a development-time dependency with no fixed release in Prisma 7.10.1 yet and is not part of the app's runtime bundle.
