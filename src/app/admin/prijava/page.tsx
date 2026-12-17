import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { Logo } from "@/components/Logo";
import { isAdminAuthenticated } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Administracija — prijava",
};

export default async function AdminLoginPage() {
  if (await isAdminAuthenticated()) redirect("/admin");
  const adminCount = await prisma.adminUser.count({ where: { active: true } });
  const configured = adminCount > 0 && Boolean(process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-12">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 top-0 h-80 w-80 rounded-full bg-mint opacity-70 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-amber-soft opacity-60 blur-3xl"
      />

      <div className="relative w-full max-w-md rounded-[28px] border border-line bg-surface p-6 shadow-[0_30px_70px_-42px_rgba(19,37,30,0.45)] sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <Logo />
          <span className="rounded-full bg-forest px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
            Admin
          </span>
        </div>

        <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-ink">
          Prijava za administraciju
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Prijavite se svojim administratorskim nalogom. U zavisnosti od role, možete moderirati
          osvrte, uređivati vozila i kvarove, unositi cene i upravljati nalozima.
        </p>

        {configured ? (
          <LoginForm />
        ) : (
          <div className="mt-5 rounded-2xl border border-[#efc1ad] bg-[#fdf1eb] px-4 py-3 text-sm leading-6 text-[#8a2f13]">
            Nema aktivnih administratorskih naloga ili tajna sesije nije podešena. Pokrenite{" "}
            <code>npm run db:setup</code> da biste napravili podrazumevani nalog iz{" "}
            <code>.env</code> fajla (<code>ADMIN_EMAIL</code>, <code>ADMIN_PASSWORD</code>).
          </div>
        )}

        <div className="mt-6 border-t border-line/80 pt-4 text-center">
          <Link href="/" className="text-xs font-medium text-muted transition-colors hover:text-ink">
            ← Nazad na sajt
          </Link>
        </div>
      </div>
    </div>
  );
}
