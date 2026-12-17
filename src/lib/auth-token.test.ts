import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ADMIN_SESSION_TTL_SECONDS,
  createSessionToken,
  verifyAdminPassword,
  verifySessionToken,
} from "./auth-token";

const NOW = new Date("2026-12-17T12:00:00.000Z").getTime();
const originalPassword = process.env.ADMIN_PASSWORD;
const originalSecret = process.env.ADMIN_SESSION_SECRET;

beforeAll(() => {
  process.env.ADMIN_PASSWORD = "tajna-lozinka";
  process.env.ADMIN_SESSION_SECRET = "tajni-session-secret";
});

afterAll(() => {
  if (originalPassword === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = originalPassword;
  if (originalSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
  else process.env.ADMIN_SESSION_SECRET = originalSecret;
});

describe("admin prijava i sesija", () => {
  it("proverava lozinku bez otkrivanja dužine", () => {
    expect(verifyAdminPassword("tajna-lozinka")).toBe(true);
    expect(verifyAdminPassword("pogrešna")).toBe(false);
    expect(verifyAdminPassword("tajna-lozinka-ali-duže")).toBe(false);
    expect(verifyAdminPassword("")).toBe(false);
  });

  it("potpisuje sesiju i prihvata je samo do isteka (12 sati)", () => {
    const token = createSessionToken(NOW);
    expect(verifySessionToken(token, NOW)).toBe(true);
    expect(verifySessionToken(token, NOW + 60_000)).toBe(true);
    expect(verifySessionToken(token, NOW + ADMIN_SESSION_TTL_SECONDS * 1000 - 1000)).toBe(true);
    expect(verifySessionToken(token, NOW + ADMIN_SESSION_TTL_SECONDS * 1000 + 1)).toBe(false);
  });

  it("odbija izmenjen, prazan ili lažni token", () => {
    const token = createSessionToken(NOW);
    expect(verifySessionToken(undefined, NOW)).toBe(false);
    expect(verifySessionToken("", NOW)).toBe(false);
    expect(verifySessionToken("admin.9999999999.lazni-potpis", NOW)).toBe(false);
    expect(verifySessionToken(`${token}x`, NOW)).toBe(false);
    expect(verifySessionToken(token.replace("admin.", "user."), NOW)).toBe(false);
  });

  it("token potpisan drugim secretom nije validan", () => {
    const token = createSessionToken(NOW);
    process.env.ADMIN_SESSION_SECRET = "drugi-secret";
    try {
      expect(verifySessionToken(token, NOW)).toBe(false);
    } finally {
      process.env.ADMIN_SESSION_SECRET = "tajni-session-secret";
    }
  });

  it("kada ADMIN_PASSWORD nije podešen, prijava uvek ne uspeva", () => {
    delete process.env.ADMIN_PASSWORD;
    try {
      expect(verifyAdminPassword("bilo-šta")).toBe(false);
    } finally {
      process.env.ADMIN_PASSWORD = "tajna-lozinka";
    }
  });
});
