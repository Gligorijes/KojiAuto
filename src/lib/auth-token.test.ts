import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ADMIN_SESSION_TTL_SECONDS,
  base32Decode,
  base32Encode,
  buildOtpauthUri,
  createSessionToken,
  generateTotpCode,
  generateTotpSecret,
  hashPassword,
  verifyPassword,
  verifySessionToken,
  verifyTotpCode,
} from "./auth-token";

const NOW = new Date("2026-12-17T12:00:00.000Z").getTime();
const originalSecret = process.env.ADMIN_SESSION_SECRET;
const originalPassword = process.env.ADMIN_PASSWORD;

beforeAll(() => {
  process.env.ADMIN_SESSION_SECRET = "tajni-session-secret";
});

afterAll(() => {
  if (originalSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
  else process.env.ADMIN_SESSION_SECRET = originalSecret;
  if (originalPassword === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = originalPassword;
});

describe("lozinke (scrypt)", () => {
  it("hešira lozinku sa nasumičnom soli i proverava je", () => {
    const hashA = hashPassword("moja-lozinka-123");
    const hashB = hashPassword("moja-lozinka-123");
    expect(hashA).not.toBe(hashB);
    expect(hashA.startsWith("scrypt$")).toBe(true);
    expect(hashA).not.toContain("moja-lozinka-123");
    expect(verifyPassword("moja-lozinka-123", hashA)).toBe(true);
    expect(verifyPassword("moja-lozinka-123", hashB)).toBe(true);
    expect(verifyPassword("pogrešna", hashA)).toBe(false);
  });

  it("odbija neispravan format heša", () => {
    expect(verifyPassword("bilo-šta", "")).toBe(false);
    expect(verifyPassword("bilo-šta", "plain-tekst")).toBe(false);
    expect(verifyPassword("bilo-šta", "scrypt$zz$zz")).toBe(false);
  });
});

describe("sesija administratora", () => {
  it("potpisuje userId + sessionVersion i prihvata token do isteka (12h)", () => {
    const token = createSessionToken("user-1", 3, NOW);
    expect(verifySessionToken(token, NOW)).toEqual({ userId: "user-1", sessionVersion: 3 });
    expect(verifySessionToken(token, NOW + 60_000)).toEqual({ userId: "user-1", sessionVersion: 3 });
    expect(verifySessionToken(token, NOW + ADMIN_SESSION_TTL_SECONDS * 1000 - 1000)).toEqual({
      userId: "user-1",
      sessionVersion: 3,
    });
    expect(verifySessionToken(token, NOW + ADMIN_SESSION_TTL_SECONDS * 1000 + 1)).toBeNull();
  });

  it("odbija izmenjen, prazan ili lažni token", () => {
    const token = createSessionToken("user-1", 3, NOW);
    expect(verifySessionToken(undefined, NOW)).toBeNull();
    expect(verifySessionToken("", NOW)).toBeNull();
    expect(verifySessionToken("user-1.3.9999999999.lazni", NOW)).toBeNull();
    expect(verifySessionToken(`${token}x`, NOW)).toBeNull();
    expect(verifySessionToken(token.replace("user-1.", "user-2."), NOW)).toBeNull();
    expect(verifySessionToken(token.replace(".3.", ".4."), NOW)).toBeNull();
  });

  it("token potpisan drugim secretom nije validan", () => {
    const token = createSessionToken("user-1", 0, NOW);
    process.env.ADMIN_SESSION_SECRET = "drugi-secret";
    try {
      expect(verifySessionToken(token, NOW)).toBeNull();
    } finally {
      process.env.ADMIN_SESSION_SECRET = "tajni-session-secret";
    }
  });

  it("bez session secreta ne izdaje tokene", () => {
    // Remove both the dedicated secret and the password fallback (CI sets env vars globally).
    delete process.env.ADMIN_SESSION_SECRET;
    delete process.env.ADMIN_PASSWORD;
    try {
      expect(() => createSessionToken("user-1", 0, NOW)).toThrow();
      expect(verifySessionToken("user-1.0.9999999999.abc", NOW)).toBeNull();
    } finally {
      process.env.ADMIN_SESSION_SECRET = "tajni-session-secret";
      if (originalPassword !== undefined) process.env.ADMIN_PASSWORD = originalPassword;
    }
  });
});

describe("TOTP (2FA)", () => {
  // RFC 6238 test vector: ASCII secret "12345678901234567890" at T=59s.
  const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890", "ascii"));

  it("base32 round-trip i RFC 6238 vektor", () => {
    const bytes = Buffer.from([0xde, 0xad, 0xbe, 0xef, 0x01]);
    expect(base32Decode(base32Encode(bytes)).equals(bytes)).toBe(true);
    expect(generateTotpSecret()).toMatch(/^[A-Z2-7]{32}$/);
    expect(generateTotpCode(RFC_SECRET, 59_000, 30, 8)).toBe("94287082");
  });

  it("prihvata trenutni kod i susedni vremenski prozor, odbija ostale", () => {
    const secret = generateTotpSecret();
    const now = NOW;
    const code = generateTotpCode(secret, now);
    expect(verifyTotpCode(secret, code, now)).toBe(true);
    expect(verifyTotpCode(secret, generateTotpCode(secret, now - 30_000), now)).toBe(true);
    expect(verifyTotpCode(secret, generateTotpCode(secret, now + 30_000), now)).toBe(true);
    expect(verifyTotpCode(secret, generateTotpCode(secret, now - 90_000), now)).toBe(false);
    expect(verifyTotpCode(secret, "12345", now)).toBe(false);
    expect(verifyTotpCode(secret, "abcdef", now)).toBe(false);
  });

  it("gradi ispravan otpauth URI", () => {
    const uri = buildOtpauthUri({ secret: RFC_SECRET, accountName: "ana@example.com" });
    expect(uri).toContain("otpauth://totp/KojiAuto:ana%40example.com?");
    expect(uri).toContain(`secret=${RFC_SECRET}`);
    expect(uri).toContain("issuer=KojiAuto");
  });
});
