import type { ReactNode } from "react";
import Link from "next/link";
import { logoutAction } from "@/actions/auth";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const pendingCount = await prisma.review.count({ where: { approved: false } });

  return (
    <div className="min-h-screen">
      <header className="bg-forest text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link href="/admin" className="flex items-center gap-2.5" aria-label="KojiAuto administracija">
            <span className="relative inline-grid h-9 w-9 place-items-center rounded-xl bg-white/10 font-display text-lg font-bold leading-none text-white">
              K
              <span
                aria-hidden
                className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-ember ring-2 ring-forest"
              />
            </span>
            <span className="font-display text-xl font-bold leading-none tracking-tight">
              Koji<span className="text-[#f3a37f]">Auto</span>
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/80">
              Admin
            </span>
          </Link>

          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/"
              className="hidden rounded-full px-3 py-1.5 font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white sm:inline-flex"
            >
              ← Nazad na sajt
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-full border border-white/20 px-3 py-1.5 font-semibold text-white/90 transition-colors hover:bg-white/10"
              >
                Odjavi se
              </button>
            </form>
          </div>
        </div>
        <AdminNav pendingCount={pendingCount} />
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">{children}</main>
    </div>
  );
}
