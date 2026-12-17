"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminPermission } from "@/lib/permissions";

type NavItem = {
  href: string;
  label: string;
  exact?: boolean;
  permission: AdminPermission;
  badgeKey?: "osvrti" | "ispravke";
};

const ITEMS: NavItem[] = [
  { href: "/admin", label: "Pregled", exact: true, permission: "dashboard" },
  { href: "/admin/osvrti", label: "Osvrti", permission: "reviews", badgeKey: "osvrti" },
  { href: "/admin/ispravke", label: "Ispravke", permission: "corrections", badgeKey: "ispravke" },
  { href: "/admin/vozila", label: "Vozila", permission: "cars" },
  { href: "/admin/cene", label: "Cene", permission: "prices" },
  { href: "/admin/obavestenja", label: "Obaveštenja", permission: "outbox" },
  { href: "/admin/nalozi", label: "Nalozi", permission: "users" },
  { href: "/admin/revizija", label: "Revizija", permission: "audit" },
];

export function AdminNav({
  permissions,
  badges,
}: {
  permissions: AdminPermission[];
  badges: { osvrti: number; ispravke: number };
}) {
  const pathname = usePathname();
  const visibleItems = ITEMS.filter((item) => permissions.includes(item.permission));

  return (
    <nav aria-label="Administracija" className="border-t border-white/10">
      <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pt-2 sm:px-8">
        {visibleItems.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const badge = item.badgeKey ? badges[item.badgeKey] : 0;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-t-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-paper text-forest"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                {item.label}
                {badge > 0 ? (
                  <span className="rounded-full bg-ember px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
