import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  createSessionToken,
  verifySessionToken,
} from "./auth-token";
import type { AdminRole } from "./domain";
import { can, type AdminPermission } from "./permissions";
import { prisma } from "./prisma";

export type AdminSessionUser = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  totpEnabled: boolean;
};

export type AdminSession = {
  user: AdminSessionUser;
};

/** Reads and validates the signed session cookie against the active DB admin account. */
export async function getAdminSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const payload = verifySessionToken(store.get(ADMIN_COOKIE_NAME)?.value);
  if (!payload) return null;

  const user = await prisma.adminUser.findUnique({ where: { id: payload.userId } });
  if (!user || !user.active || user.sessionVersion !== payload.sessionVersion) return null;

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as AdminRole,
      totpEnabled: user.totpEnabled,
    },
  };
}

export async function isAdminAuthenticated(): Promise<boolean> {
  return Boolean(await getAdminSession());
}

/** Use in guarded layouts and any admin area without a more specific permission. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/prijava");
  return session;
}

/** Use in admin pages and in EVERY Server Action of that area. */
export async function requirePermission(permission: AdminPermission): Promise<AdminSession> {
  const session = await requireAdmin();
  if (!can(session.user.role, permission)) {
    redirect("/admin?pristup=odbijen");
  }
  return session;
}

/** Only call from a Server Action or Route Handler. */
export async function setAdminSessionCookie(userId: string, sessionVersion: number): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_COOKIE_NAME, createSessionToken(userId, sessionVersion), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });
}

/** Only call from a Server Action or Route Handler. */
export async function clearAdminSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_COOKIE_NAME);
}
