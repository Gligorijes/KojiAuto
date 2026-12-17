import { prisma } from "./prisma";

/**
 * Price loading abstraction.
 *
 * Manual price entry and CSV import both store snapshots in the database, and
 * DatabasePriceSource serves them to the rest of the app. A future, explicitly
 * permitted API can implement PriceSource and be combined with the database
 * source without touching filtering, ranking or page code.
 *
 * Prices are NEVER scraped from polovniautomobili.com or any site that forbids it.
 */

export type PriceSnapshot = {
  id: string;
  variantId: string;
  modelYear: number;
  minEur: number;
  medianEur: number;
  maxEur: number;
  adsCount: number;
  source: string;
  sourceUrl: string | null;
  region: string | null;
  date: Date;
  isDemo: boolean;
  createdAt: Date;
};

export type PriceQuery = {
  /** Optional restriction to specific variants. An empty array returns no prices. */
  variantIds?: readonly string[];
  /** Optional lower bound for the snapshot date. */
  since?: Date;
};

export interface PriceSource {
  readonly id: string;
  readonly label: string;
  loadPrices(query?: PriceQuery): Promise<PriceSnapshot[]>;
}

export class DatabasePriceSource implements PriceSource {
  readonly id = "database";
  readonly label = "Baza (ručni unos i CSV uvoz)";

  async loadPrices(query: PriceQuery = {}): Promise<PriceSnapshot[]> {
    if (query.variantIds && query.variantIds.length === 0) return [];

    const rows = await prisma.price.findMany({
      where: {
        deletedAt: null,
        ...(query.variantIds ? { variantId: { in: [...query.variantIds] } } : {}),
        ...(query.since ? { date: { gte: query.since } } : {}),
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    });

    return rows.map((row) => ({
      id: row.id,
      variantId: row.variantId,
      modelYear: row.modelYear,
      minEur: row.minEur,
      medianEur: row.medianEur,
      maxEur: row.maxEur,
      adsCount: row.adsCount,
      source: row.source,
      sourceUrl: row.sourceUrl,
      region: row.region,
      date: row.date,
      isDemo: row.isDemo,
      createdAt: row.createdAt,
    }));
  }
}

/** The price source used by search, detail and compare pages. */
export const priceSource: PriceSource = new DatabasePriceSource();
