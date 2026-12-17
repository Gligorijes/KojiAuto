import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Backs up the local SQLite database file into ./backups with a timestamp.
 * For PostgreSQL use pg_dump in your deployment environment instead.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  try {
    const envText = readFileSync(path.join(root, ".env"), "utf8");
    const match = envText.match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m);
    return match?.[1]?.trim();
  } catch {
    return undefined;
  }
}

const databaseUrl = readDatabaseUrl();
if (!databaseUrl || !databaseUrl.startsWith("file:")) {
  console.error(
    "db:backup podržava samo SQLite DATABASE_URL (file:...). Za PostgreSQL koristite pg_dump.",
  );
  process.exit(1);
}

const rawPath = databaseUrl.slice("file:".length);
const source = path.isAbsolute(rawPath) ? rawPath : path.resolve(root, rawPath);
if (!existsSync(source)) {
  console.error(`Baza nije pronađena na putanji: ${source}`);
  process.exit(1);
}

const backupDir = path.join(root, "backups");
mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const target = path.join(backupDir, `koji-auto-${stamp}.db`);
copyFileSync(source, target);

const sizeKb = (statSync(target).size / 1024).toFixed(1);
console.log(`Backup sačuvan: ${path.relative(root, target)} (${sizeKb} KB)`);
console.log("Za potpuni backup uključite i folder public/uploads (fotografije osvrta).");
