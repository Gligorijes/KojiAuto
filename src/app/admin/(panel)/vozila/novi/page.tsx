import type { Metadata } from "next";
import Link from "next/link";
import { CarModelForm } from "@/components/admin/CarModelForm";
import { requirePermission } from "@/lib/auth";
import { todayInputValue } from "@/lib/forms";

export const metadata: Metadata = {
  title: "Novo vozilo — administracija",
};

export default async function NewCarPage() {
  await requirePermission("cars");
  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/vozila"
          className="text-xs font-semibold text-moss transition-colors hover:text-forest"
        >
          ← Sva vozila
        </Link>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
          Administracija
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Novo vozilo
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Unesite model i generaciju. Vozilo se čuva kao stvaran podatak (bez DEMO oznake), pa je
          URL izvora obavezan. Nakon kreiranja otvara se stranica na kojoj dodajete varijante.
        </p>
      </div>

      <div className="rounded-2xl border border-[#e7c98f] bg-amber-soft/70 px-4 py-3.5 text-xs leading-5 text-ink/85">
        Ne unosite izmišljene podatke kao stvarne. Ako nemate proveren izvor za specifikaciju,
        ostavite DEMO podatke onakvima kakvi jesu ili dodajte sopstveni izvor koji stvarno
        dokumentuje podatke.
      </div>

      <CarModelForm mode="create" defaultSourceCheckedDate={todayInputValue(new Date())} />
    </div>
  );
}
