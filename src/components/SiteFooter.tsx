import Link from "next/link";
import { LogoMark } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-surface/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <LogoMark />
          <div>
            <p className="font-display text-lg font-bold leading-none text-ink">
              Koji<span className="text-ember">Auto</span>
            </p>
            <p className="mt-1.5 text-xs text-muted">Vodič za polovne automobile u Srbiji.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
          <Link href="/" className="transition-colors hover:text-ink">
            Pretraga
          </Link>
          <Link href="/poredjenje" className="transition-colors hover:text-ink">
            Poređenje
          </Link>
          <Link href="/admin" className="transition-colors hover:text-ink">
            Administracija
          </Link>
        </div>
        <p className="max-w-md text-xs leading-5 text-muted lg:text-right">
          Cene su u evrima i dolaze iz ručnog unosa i CSV uvoza. DEMO oznaka znači da su podaci
          izmišljeni primeri za razvoj aplikacije. Ne skrejpujemo sajtove koji to zabranjuju.
        </p>
      </div>
    </footer>
  );
}
