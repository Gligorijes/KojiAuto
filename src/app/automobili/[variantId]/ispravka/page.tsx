import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DemoBadge } from "@/components/Badges";
import { SpecCorrectionForm } from "@/components/SpecCorrectionForm";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getCatalog } from "@/lib/cars";
import { bodyLabel, fuelLabel, gearboxLabel } from "@/lib/labels";
import { findVariantContext } from "@/lib/ranking";
import { correctionFieldsForVariant } from "@/lib/spec-corrections";

export const metadata: Metadata = {
  title: "Predloži ispravku podataka",
};

export default async function SpecCorrectionPage({
  params,
}: {
  params: Promise<{ variantId: string }>;
}) {
  const { variantId } = await params;
  const catalog = await getCatalog();
  const found = findVariantContext(catalog, variantId);
  if (!found) notFound();

  const { car, variant } = found;
  const isDemo = car.isDemo || variant.isDemo;
  const fields = correctionFieldsForVariant(variant);

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main id="sadrzaj" className="mx-auto max-w-3xl px-5 pt-6 sm:px-8">
        <nav aria-label="Putanja" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <Link href="/" className="transition-colors hover:text-ink">
            Početna
          </Link>
          <span aria-hidden>/</span>
          <Link href={`/automobili/${variant.id}`} className="transition-colors hover:text-ink">
            {car.make} {car.model} {variant.engine}
          </Link>
          <span aria-hidden>/</span>
          <span className="text-ink">Predlog ispravke</span>
        </nav>

        <div className="mt-5 rounded-[28px] border border-line bg-forest p-5 text-white sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
              Podaci koje održava zajednica
            </p>
            {isDemo ? <DemoBadge /> : null}
          </div>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            Predloži ispravku za {car.make} {car.model} {variant.engine}
          </h1>
          <p className="mt-2 text-sm leading-6 text-white/75">
            {fuelLabel(variant.fuel)} · {variant.hp} ks · {gearboxLabel(variant.gearbox)} ·{" "}
            {bodyLabel(variant.body)} · {car.generation}
          </p>
        </div>

        <div className="mt-5 rounded-2xl border border-[#e7c98f] bg-amber-soft/70 px-4 py-3.5 text-xs leading-5 text-ink/85">
          Našli ste grešku u specifikaciji? Pošaljite predlog sa linkom ka izvoru koji dokazuje
          ispravku. Administrator pregleda svaki predlog pre nego što ga prihvati ili odbije.
          {isDemo
            ? " Ovaj automobil je trenutno u DEMO setu; ako predlog bude prihvaćen, ispravka se upisuje, ali oznaka DEMO ostaje dok se ne unesu kompletni stvarni podaci."
            : ""}
        </div>

        <div className="mt-5">
          <SpecCorrectionForm variantId={variant.id} fields={fields} />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
