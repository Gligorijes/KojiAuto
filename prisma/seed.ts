import "dotenv/config";
import { hashPassword } from "../src/lib/auth-token";
import { prisma } from "../src/lib/prisma";
import { prepareDemoData } from "./demo-data";

/**
 * Resets the database and loads the fictional DEMO dataset.
 * Every row is written with isDemo: true and example.invalid source URLs.
 * Do not run this against a database that contains real data you want to keep.
 */

async function main(): Promise<void> {
  const prepared = prepareDemoData({ now: new Date() });

  const totals = prepared.reduce(
    (acc, car) => {
      acc.models += 1;
      for (const variant of car.variants) {
        acc.variants += 1;
        acc.prices += variant.prices.length;
        acc.reviews += variant.reviews.length;
        for (const review of variant.reviews) {
          if (review.approved) acc.approvedReviews += 1;
          else acc.pendingReviews += 1;
        }
      }
      acc.issues += car.issues.length;
      return acc;
    },
    {
      models: 0,
      variants: 0,
      prices: 0,
      issues: 0,
      reviews: 0,
      approvedReviews: 0,
      pendingReviews: 0,
    },
  );

  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@koji-auto.local").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? "kojiauto-admin";

  await prisma.$transaction(
    async (tx) => {
      await tx.helpfulVote.deleteMany();
      await tx.reviewReport.deleteMany();
      await tx.specCorrection.deleteMany();
      await tx.review.deleteMany();
      await tx.price.deleteMany();
      await tx.knownIssue.deleteMany();
      await tx.variant.deleteMany();
      await tx.carModel.deleteMany();
      await tx.savedSearch.deleteMany();
      await tx.emailOutbox.deleteMany();
      await tx.auditLog.deleteMany();
      await tx.searchLog.deleteMany();
      await tx.adminUser.deleteMany();

      await tx.adminUser.create({
        data: {
          email: adminEmail,
          name: "Glavni administrator",
          passwordHash: hashPassword(adminPassword),
          role: "admin",
          active: true,
          totpEnabled: false,
        },
      });

      for (const car of prepared) {
        const createdModel = await tx.carModel.create({ data: car.data });
        const variantIds = new Map<string, string>();

        for (const variant of car.variants) {
          const createdVariant = await tx.variant.create({
            data: { ...variant.data, carModelId: createdModel.id },
          });
          variantIds.set(variant.key, createdVariant.id);

          await tx.price.createMany({
            data: variant.prices.map((price) => ({ ...price, variantId: createdVariant.id })),
          });

          if (variant.reviews.length > 0) {
            await tx.review.createMany({
              data: variant.reviews.map((review) => ({ ...review, variantId: createdVariant.id })),
            });
          }
        }

        for (const issue of car.issues) {
          const variantId = issue.variantKey ? variantIds.get(issue.variantKey) : null;
          if (issue.variantKey && !variantId) {
            throw new Error(`Nepoznata varijanta ${issue.variantKey} za problem u modelu ${car.key}.`);
          }
          await tx.knownIssue.create({
            data: { ...issue.data, carModelId: createdModel.id, variantId },
          });
        }
      }
    },
    { timeout: 30_000 },
  );

  console.log("DEMO baza je spremna — svi podaci su izmišljeni primeri.");
  console.log(`Modela: ${totals.models}`);
  console.log(`Varijanti: ${totals.variants}`);
  console.log(`Unosa cena: ${totals.prices}`);
  console.log(`Poznatih problema: ${totals.issues}`);
  console.log(
    `Osvrta: ${totals.reviews} (${totals.approvedReviews} odobrenih, ${totals.pendingReviews} na čekanju)`,
  );
  console.log(`Admin nalog: ${adminEmail} (lozinka iz ADMIN_PASSWORD, 2FA isključen)`);
}

main()
  .catch((error: unknown) => {
    console.error("Greška pri punjenju DEMO baze:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
