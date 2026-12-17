import type { AdminRole } from "./domain";

/** Coarse-grained permissions for admin panel areas. */
export const ADMIN_PERMISSIONS = [
  "dashboard",
  "reviews",
  "cars",
  "prices",
  "corrections",
  "outbox",
  "users",
  "audit",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<AdminRole, readonly AdminPermission[]> = {
  admin: ADMIN_PERMISSIONS,
  editor: ["dashboard", "cars", "prices", "corrections", "outbox"],
  moderator: ["dashboard", "reviews"],
};

export function can(role: string, permission: AdminPermission): boolean {
  const allowed = ROLE_PERMISSIONS[role as AdminRole];
  return allowed ? allowed.includes(permission) : false;
}

export function permissionsForRole(role: string): AdminPermission[] {
  const allowed = ROLE_PERMISSIONS[role as AdminRole];
  return allowed ? [...allowed] : [];
}
