import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { primaryButtonClass } from "@/components/form/styles";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Verifikacija osvrta",
  robots: { index: false },
};

export default async function VerificationResultPage({
  params,
}: {
  params: Promise<{ status: string }>;
}) {
  const { status } = await params;
  if (status !== "uspeh" && status !== "neuspeh") notFound();
  const success = status === "uspeh";

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main id="sadrzaj" className="mx-auto max-w-2xl px-5 pt-16 text-center sm:px-8">
        <div className="rounded-[28px] border border-line bg-surface p-6 sm:p-10">
          <p
            className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${
              success ? "text-moss" : "text-ember"
            }`}
          >
            {success ? "Email potvrđen" : "Link nije važeći"}
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {success ? "Hvala! Osvrt je označen kao verifikovan vlasnik." : "Link za verifikaciju više nije aktivan."}
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-muted">
            {success
              ? "Email adresa je potvrđena i ne prikazuje se javno. Kada administrator odobri osvrt, pored imena će stajati oznaka „Verifikovan vlasnik“, a dobićete i email obaveštenje."
              : "Link je možda već iskorišćen, istekao ili je osvrt u međuvremenu obrisan. Ako ste poslali novi osvrt sa email adresom, proverite najnoviji email."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/" className={primaryButtonClass}>
              Na pretragu automobila
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
