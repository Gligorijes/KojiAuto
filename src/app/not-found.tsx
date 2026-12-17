import Link from "next/link";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main id="sadrzaj" className="mx-auto max-w-2xl px-5 pt-16 text-center sm:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Greška 404</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
          Stranica nije pronađena
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-muted">
          Automobil ili stranica koju tražite više ne postoji u bazi, ili je link pogrešan. Vratite
          se na pretragu i izaberite drugi model.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/" className={primaryButtonClass}>
            Na pretragu automobila
          </Link>
          <Link href="/poredjenje" className={secondaryButtonClass}>
            Poređenje
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
