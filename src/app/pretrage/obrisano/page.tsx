import type { Metadata } from "next";
import Link from "next/link";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Pretraga obrisana",
  robots: { index: false },
};

export default function DeletedSavedSearchPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main id="sadrzaj" className="mx-auto max-w-2xl px-5 pt-16 text-center sm:px-8">
        <div className="rounded-[28px] border border-line bg-surface p-6 sm:p-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
            Sačuvane pretrage
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Pretraga je obrisana
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-muted">
            Više nećete dobijati obaveštenja za tu pretragu. Možete napraviti novu pretragu i
            sačuvati je na stranici rezultata.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/#pretraga" className={primaryButtonClass}>
              Nova pretraga
            </Link>
            <Link href="/" className={secondaryButtonClass}>
              Početna
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
