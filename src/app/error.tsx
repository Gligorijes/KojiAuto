"use client";

import { useEffect } from "react";
import Link from "next/link";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="sadrzaj" className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md rounded-[28px] border border-line bg-surface p-6 text-center sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ember">
          Nešto je pošlo naopako
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink">
          Došlo je do greške
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Pokušajte ponovo. Ako se greška ponavlja, proverite da li je baza podataka dostupna i
          da li su .env promenljive ispravno podešene.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={reset} className={primaryButtonClass}>
            Pokušaj ponovo
          </button>
          <Link href="/" className={secondaryButtonClass}>
            Na početnu
          </Link>
        </div>
      </div>
    </main>
  );
}
