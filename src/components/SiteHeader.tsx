import Link from "next/link";
import { Logo } from "./Logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-1" aria-label="Glavna navigacija">
          <Link
            href="/"
            className="hidden rounded-full px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-ink sm:inline-flex"
          >
            Pretraga
          </Link>
          <Link
            href="/poredjenje"
            className="inline-flex rounded-full px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
          >
            Poređenje
          </Link>
          <Link
            href="/#rezultati"
            className="ml-1 hidden items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-moss sm:inline-flex"
          >
            Nađi auto
            <span aria-hidden>→</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
