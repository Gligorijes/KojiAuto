"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav({ pendingCount }: { pendingCount: number }) {
  const pathname = usePathname();

  const items: Array<{ href: string; label: string; exact?: boolean; badge?: number }> = [
    { href: "/admin", label: "Pregled", exact: true },
    { href: "/admin/osvrti", label: "Osvrti", badge: pendingCount },
    { href: "/admin/vozila", label: "Vozila" },
    { href: "/admin/cene", label: "Cene" },
  ];

  return (
    <nav aria-label="Administracija" className="border-t border-white/10">
      <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pt-2 sm:px-8">
        {items.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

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
                {item.badge && item.badge > 0 ? (
                  <span className="rounded-full bg-ember px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {item.badge}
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
