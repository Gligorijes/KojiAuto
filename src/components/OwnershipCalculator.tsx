"use client";

import { useId, useState } from "react";
import { formatConsumption, formatEur, formatNumber } from "@/lib/format";

type FieldKey =
  | "annualKm"
  | "fuelPrice"
  | "registration"
  | "insurance"
  | "service"
  | "tires"
  | "initial";

const INITIAL_VALUES: Record<FieldKey, string> = {
  annualKm: "15000",
  fuelPrice: "",
  registration: "",
  insurance: "",
  service: "",
  tires: "",
  initial: "",
};

function toNumber(value: string): number {
  const normalized = value.trim().replace(",", ".");
  if (normalized === "") return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function MoneyField({
  label,
  value,
  onChange,
  placeholder,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-ink">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-1 block w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-moss focus:ring-2 focus:ring-moss/20"
      />
      {hint ? <p className="mt-1 text-[11px] leading-4 text-muted">{hint}</p> : null}
    </div>
  );
}

/**
 * Interactive, editable estimate of yearly ownership costs.
 * No real-world prices are baked in: every cost field starts empty so the
 * buyer enters local fuel prices, registration, insurance, service and tyres.
 */
export function OwnershipCalculator({
  consumptionL100km,
  fuel,
}: {
  consumptionL100km: number;
  fuel: string;
}) {
  const [values, setValues] = useState<Record<FieldKey, string>>(INITIAL_VALUES);

  const set = (key: FieldKey) => (value: string) =>
    setValues((current) => ({ ...current, [key]: value }));

  const annualKm = toNumber(values.annualKm);
  const fuelPrice = toNumber(values.fuelPrice);
  const registration = toNumber(values.registration);
  const insurance = toNumber(values.insurance);
  const service = toNumber(values.service);
  const tires = toNumber(values.tires);
  const initial = toNumber(values.initial);

  const fuelCost = (annualKm / 100) * consumptionL100km * fuelPrice;
  const fixedCosts = registration + insurance + service + tires;
  const annualTotal = fuelCost + fixedCosts;
  const firstYearTotal = annualTotal + initial;
  const hasAnyInput = fuelPrice + fixedCosts + initial > 0;

  const isElectric = fuel === "electric";
  const energyUnit = isElectric ? "kWh" : "l";
  const energyWord = isElectric ? "Cena struje (€/kWh)" : "Cena goriva (€/l)";

  return (
    <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
      <div>
        <div className="grid gap-3 sm:grid-cols-2">
          <MoneyField
            label="Godišnja kilometraža (km)"
            value={values.annualKm}
            onChange={set("annualKm")}
            placeholder="npr. 15000"
          />
          <MoneyField
            label={energyWord}
            value={values.fuelPrice}
            onChange={set("fuelPrice")}
            placeholder={isElectric ? "npr. 0.20" : "npr. 1.75"}
            hint={`Potrošnja: ${formatConsumption(consumptionL100km, fuel)}`}
          />
          <MoneyField
            label="Registracija godišnje (€)"
            value={values.registration}
            onChange={set("registration")}
            placeholder="npr. 250"
          />
          <MoneyField
            label="Osiguranje godišnje (€)"
            value={values.insurance}
            onChange={set("insurance")}
            placeholder="npr. 180"
          />
          <MoneyField
            label="Redovan servis godišnje (€)"
            value={values.service}
            onChange={set("service")}
            placeholder="npr. 300"
          />
          <MoneyField
            label="Gume godišnje (€)"
            value={values.tires}
            onChange={set("tires")}
            placeholder="npr. 120"
          />
          <div className="sm:col-span-2">
            <MoneyField
              label="Dodatni trošak odmah po kupovini (€)"
              value={values.initial}
              onChange={set("initial")}
              placeholder="npr. 300 (mali servis, kočnice…)"
              hint="Jednokratni troškovi koje očekujete u prvim mesecima."
            />
          </div>
        </div>
        <p className="mt-3 text-[11px] leading-5 text-muted">
          Polja za troškove su namerno prazna — unesite svoje lokalne cene. Procena je informativna
          i ne predstavlja zvaničan cenovnik. Trošak energenta = kilometraža / 100 × potrošnja × cena
          po {energyUnit}.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl bg-paper/70 p-4">
        <div className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-2.5 text-sm">
          <span className="text-muted">Trošak energenta godišnje</span>
          <span className="font-semibold tabular-nums text-ink">{formatEur(Math.round(fuelCost))}</span>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-2.5 text-sm">
          <span className="text-muted">Registracija, osiguranje, servis i gume</span>
          <span className="font-semibold tabular-nums text-ink">{formatEur(Math.round(fixedCosts))}</span>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-2.5">
          <span className="text-sm text-muted">Ukupno godišnje</span>
          <span className="font-display text-2xl font-bold leading-none text-forest">
            {formatEur(Math.round(annualTotal))}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-2.5">
          <span className="text-sm text-muted">Prve godine (sa dodatnim troškom)</span>
          <span className="font-display text-2xl font-bold leading-none text-ink">
            {formatEur(Math.round(firstYearTotal))}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3 text-xs text-muted">
          <span>Prosečno mesečno (godišnje / 12)</span>
          <span className="font-semibold tabular-nums text-ink">
            {formatEur(Math.round(annualTotal / 12))}
          </span>
        </div>
        {!hasAnyInput ? (
          <p className="mt-1 rounded-xl bg-amber-soft/70 px-3 py-2 text-[11px] leading-5 text-ink/80">
            Unesite cenu energenta i troškove da biste dobili procenu. Bez unosa je prikazana samo
            nula — ne koristimo izmišljene cene goriva, registracije ili osiguranja.
          </p>
        ) : (
          <p className="mt-1 text-[11px] leading-5 text-muted">
            {formatNumber(annualKm)} km godišnje × {formatConsumption(consumptionL100km, fuel)}.
            Proverite tačne iznose kod osiguravajuće kuće, registracije i svog servisera.
          </p>
        )}
      </div>
    </div>
  );
}
