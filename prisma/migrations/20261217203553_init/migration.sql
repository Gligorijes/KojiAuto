-- CreateTable
CREATE TABLE "CarModel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "generation" TEXT NOT NULL,
    "productionFrom" INTEGER NOT NULL,
    "productionTo" INTEGER NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "sourceUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Variant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "carModelId" TEXT NOT NULL,
    "engine" TEXT NOT NULL,
    "fuel" TEXT NOT NULL,
    "hp" INTEGER NOT NULL,
    "gearbox" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "weightKg" INTEGER NOT NULL,
    "zeroTo100Sec" REAL NOT NULL,
    "consumptionL100km" REAL NOT NULL,
    "safetyRating" INTEGER NOT NULL,
    "equipment" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "sourceUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Variant_carModelId_fkey" FOREIGN KEY ("carModelId") REFERENCES "CarModel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "KnownIssue" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "carModelId" TEXT NOT NULL,
    "variantId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "estimatedRepairCostEur" INTEGER NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "KnownIssue_carModelId_fkey" FOREIGN KEY ("carModelId") REFERENCES "CarModel" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "KnownIssue_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "variantId" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "reliability" INTEGER NOT NULL,
    "runningCosts" INTEGER NOT NULL,
    "comfort" INTEGER NOT NULL,
    "performance" INTEGER NOT NULL,
    "partsAvailability" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "mileage" INTEGER NOT NULL,
    "monthsOwned" INTEGER NOT NULL,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Review_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Price" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "variantId" TEXT NOT NULL,
    "modelYear" INTEGER NOT NULL,
    "minEur" INTEGER NOT NULL,
    "medianEur" INTEGER NOT NULL,
    "maxEur" INTEGER NOT NULL,
    "adsCount" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "date" DATETIME NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Price_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "CarModel_make_model_generation_key" ON "CarModel"("make", "model", "generation");

-- CreateIndex
CREATE INDEX "Variant_fuel_gearbox_body_idx" ON "Variant"("fuel", "gearbox", "body");

-- CreateIndex
CREATE UNIQUE INDEX "Variant_carModelId_engine_fuel_gearbox_hp_key" ON "Variant"("carModelId", "engine", "fuel", "gearbox", "hp");

-- CreateIndex
CREATE INDEX "KnownIssue_carModelId_idx" ON "KnownIssue"("carModelId");

-- CreateIndex
CREATE INDEX "KnownIssue_variantId_idx" ON "KnownIssue"("variantId");

-- CreateIndex
CREATE INDEX "Review_variantId_approved_idx" ON "Review"("variantId", "approved");

-- CreateIndex
CREATE INDEX "Price_variantId_modelYear_date_idx" ON "Price"("variantId", "modelYear", "date");
