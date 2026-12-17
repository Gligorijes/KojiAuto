import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Password + signed session token helpers (pure, no Next.js imports).
 * The admin panel uses one shared password from ADMIN_PASSWORD and an
 * HMAC-signed, HttpOnly cookie with a 12-hour expiry.
 */

export const ADMIN_COOKIE_NAME = "koji_admin";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12;

function safeEqual(a: string, b: string): boolean {
  const aHash = createHash("sha256").update(a).digest();
  const bHash = createHash("sha256").update(b).digest();
  return timingSafeEqual(aHash, bHash);
}

function sessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
}

export function verifyAdminPassword(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD ?? "";
  if (expected.length === 0) return false;
  return safeEqual(input, expected);
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("hex");
}

export function createSessionToken(nowMs: number = Date.now()): string {
  const secret = sessionSecret();
  if (!secret) throw new Error("ADMIN_PASSWORD / ADMIN_SESSION_SECRET nisu podešeni.");
  const expiresAt = Math.floor(nowMs / 1000) + ADMIN_SESSION_TTL_SECONDS;
  const payload = `admin.${expiresAt}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined | null, nowMs: number = Date.now()): boolean {
  if (!token) return false;
  if (!sessionSecret()) return false;

  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "admin") return false;
  const expiresAt = Number(parts[1]);
  const signature = parts[2];
  if (!Number.isFinite(expiresAt) || !signature) return false;
  if (expiresAt * 1000 <= nowMs) return false;

  return safeEqual(signature, sign(`admin.${parts[1]}`));
}
