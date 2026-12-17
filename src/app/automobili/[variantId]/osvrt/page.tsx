import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DemoBadge } from "@/components/Badges";
import { ReviewForm } from "@/components/ReviewForm";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getCatalog } from "@/lib/cars";
import { bodyLabel, fuelLabel, gearboxLabel } from "@/lib/labels";
import { findVariantContext } from "@/lib/ranking";

export const metadata: Metadata = {
  title: "Dodaj osvrt",
};

export default async function AddReviewPage({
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
          <span className="text-ink">Novi osvrt</span>
        </nav>

        <div className="mt-5 rounded-[28px] border border-line bg-forest p-5 text-white sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
              Iskustvo vlasnika
            </p>
            {isDemo ? <DemoBadge /> : null}
          </div>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            Osvrt za {car.make} {car.model} {variant.engine}
          </h1>
          <p className="mt-2 text-sm leading-6 text-white/75">
            {fuelLabel(variant.fuel)} · {variant.hp} ks · {gearboxLabel(variant.gearbox)} ·{" "}
            {bodyLabel(variant.body)} · {car.generation}
          </p>
        </div>

        <div className="mt-5 rounded-2xl border border-[#e7c98f] bg-amber-soft/70 px-4 py-3.5 text-xs leading-5 text-ink/85">
          Ovo je vaš stvarni osvrt: čuva se bez DEMO oznake, ali se ne prikazuje javno dok ga
          administrator ne odobri. Pišite samo o automobilu koji ste stvarno vozili i ne kopirajte
          tekstove sa drugih sajtova.
        </div>

        <div className="mt-5">
          <ReviewForm variantId={variant.id} />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
