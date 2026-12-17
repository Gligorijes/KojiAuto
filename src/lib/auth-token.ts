import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

/**
 * Pure security helpers (no Next.js imports): password hashing (scrypt),
 * signed admin session tokens, TOTP (RFC 6238) and anonymous voter keys.
 */

export const ADMIN_COOKIE_NAME = "koji_admin";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12;
export const VOTER_COOKIE_NAME = "koji_voter";
export const VOTER_COOKIE_TTL_SECONDS = 60 * 60 * 24 * 365;

function safeEqual(a: string, b: string): boolean {
  const aHash = createHash("sha256").update(a).digest();
  const bHash = createHash("sha256").update(b).digest();
  return timingSafeEqual(aHash, bHash);
}

/* ------------------------------- passwords ------------------------------- */

const SCRYPT_KEY_LENGTH = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, SCRYPT_KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const saltHex = parts[1] ?? "";
  const hashHex = parts[2] ?? "";
  if (!saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  if (salt.length === 0 || expected.length === 0) return false;
  const derived = scryptSync(password, salt, expected.length);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

let dummyHash: string | null = null;

/** Runs a real scrypt verification for unknown emails so timing does not leak account existence. */
export function verifyDummyPassword(password: string): void {
  dummyHash ??= hashPassword("koji-auto-dummy-password");
  verifyPassword(password, dummyHash);
}

/* ------------------------------ session token ----------------------------- */

function sessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("hex");
}

export type SessionTokenPayload = {
  userId: string;
  sessionVersion: number;
};

export function createSessionToken(
  userId: string,
  sessionVersion: number,
  nowMs: number = Date.now(),
): string {
  if (!sessionSecret()) throw new Error("ADMIN_SESSION_SECRET nije podešen.");
  const expiresAt = Math.floor(nowMs / 1000) + ADMIN_SESSION_TTL_SECONDS;
  const payload = `${userId}.${sessionVersion}.${expiresAt}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the token payload for a valid, unexpired token; null otherwise. */
export function verifySessionToken(
  token: string | undefined | null,
  nowMs: number = Date.now(),
): SessionTokenPayload | null {
  if (!token || !sessionSecret()) return null;

  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [userId, versionText, expiresText, signature] = parts;
  if (!userId || !versionText || !expiresText || !signature) return null;

  const sessionVersion = Number(versionText);
  const expiresAt = Number(expiresText);
  if (!Number.isInteger(sessionVersion) || !Number.isFinite(expiresAt) || expiresAt * 1000 <= nowMs) {
    return null;
  }

  if (!safeEqual(signature, sign(`${userId}.${versionText}.${expiresText}`))) return null;
  return { userId, sessionVersion };
}

/* ------------------------------ voter cookie ------------------------------ */

export function newVoterToken(): string {
  return randomBytes(24).toString("hex");
}

/** Anonymous, cookie-derived key stored with helpful votes (no IP address). */
export function voterKeyFromToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/* ---------------------------------- TOTP ---------------------------------- */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(input: string): Buffer {
  const normalized = input.toUpperCase().replace(/=+$/g, "").replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of normalized) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) throw new Error("Neispravan base32 secret.");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function generateTotpCode(
  secret: string,
  nowMs: number = Date.now(),
  stepSeconds = 30,
  digits = 6,
): string {
  const counter = Math.floor(nowMs / 1000 / stepSeconds);
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuffer.writeUInt32BE(counter % 0x100000000, 4);

  const hmac = createHmac("sha1", base32Decode(secret)).update(counterBuffer).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binary =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    ((hmac[offset + 1] ?? 0) << 16) |
    ((hmac[offset + 2] ?? 0) << 8) |
    (hmac[offset + 3] ?? 0);
  return String(binary % 10 ** digits).padStart(digits, "0");
}

/** Accepts the current code and one step before/after to tolerate clock drift. */
export function verifyTotpCode(
  secret: string,
  code: string,
  nowMs: number = Date.now(),
  window = 1,
): boolean {
  const normalized = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;
  for (let offset = -window; offset <= window; offset += 1) {
    const expected = generateTotpCode(secret, nowMs + offset * 30_000);
    if (safeEqual(normalized, expected)) return true;
  }
  return false;
}

export function buildOtpauthUri(input: {
  secret: string;
  accountName: string;
  issuer?: string;
}): string {
  const issuer = input.issuer ?? "KojiAuto";
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(input.accountName)}`;
  const params = new URLSearchParams({
    secret: input.secret,
    issuer,
    algorithm: "SHA1",
    digits: "6",
    period: "30",
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
