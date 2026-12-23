import Link from "next/link";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/form/styles";
import { BODIES, FUELS, GEARBOXES, STYLES } from "@/lib/domain";
import { bodyLabels, fuelLabels, gearboxLabels, styleDescriptions, styleLabels } from "@/lib/labels";
import type { SearchFilters as Filters } from "@/lib/ranking";
import { FILTER_PARAM_KEYS } from "@/lib/search-filters";

export function SearchFilters({
  filters,
  availableYears,
}: {
  filters: Filters;
  availableYears: number[];
}) {
  // Keep an active year visible even when no price snapshot exists for exactly that year
  // (e.g. "od 2000" quick query while the oldest catalog price is for 2001).
  const minYearChoices =
    filters.minYear !== undefined && !availableYears.includes(filters.minYear)
      ? [...availableYears, filters.minYear].sort((a, b) => b - a)
      : availableYears;
  const maxYearChoices =
    filters.maxYear !== undefined && !availableYears.includes(filters.maxYear)
      ? [...availableYears, filters.maxYear].sort((a, b) => b - a)
      : availableYears;

  return (
    <form
      method="get"
      action="/#rezultati"
      className="rounded-[28px] border border-line bg-surface p-5 shadow-[0_24px_60px_-48px_rgba(19,37,30,0.5)] sm:p-6 lg:p-7"
      aria-label="Filteri za pretragu automobila"
    >
      <div className="flex flex-col gap-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Pretraga</p>
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
          Šta tražiš od automobila?
        </h2>
      </div>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold text-ink">Stil kupovine</legend>
        <p className="mt-1 text-xs leading-5 text-muted">
          Stil ne izbacuje automobile iz pretrage — samo menja koliko koji kriterijum utiče na
          rangiranje.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {STYLES.map((style) => (
            <label
              key={style}
              className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line bg-paper/50 p-3 transition-colors hover:border-moss has-[:checked]:border-forest has-[:checked]:bg-mint/60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-moss/30"
            >
              <input
                type="radio"
                name={FILTER_PARAM_KEYS.style}
                value={style}
                defaultChecked={filters.style === style}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#173e32]"
              />
              <span>
                <span className="block text-sm font-semibold leading-tight text-ink">
                  {styleLabels[style]}
                </span>
                <span className="mt-1 block text-[11px] leading-4 text-muted">
                  {styleDescriptions[style]}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <div>
          <label htmlFor="filter-budzet" className={labelClass}>
            Maksimalni budžet (€)
          </label>
          <input
            id="filter-budzet"
            name={FILTER_PARAM_KEYS.maxBudget}
            type="number"
            inputMode="numeric"
            min={500}
            step={100}
            placeholder="npr. 12000"
            defaultValue={filters.maxBudget ?? ""}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="filter-maxks" className={labelClass}>
            Maksimalna snaga (ks)
          </label>
          <input
            id="filter-maxks"
            name={FILTER_PARAM_KEYS.maxHp}
            type="number"
            inputMode="numeric"
            min={30}
            step={5}
            placeholder="npr. 150"
            defaultValue={filters.maxHp ?? ""}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="filter-gorivo" className={labelClass}>
            Gorivo
          </label>
          <select
            id="filter-gorivo"
            name={FILTER_PARAM_KEYS.fuel}
            defaultValue={filters.fuel ?? ""}
            className={inputClass}
          >
            <option value="">Sva goriva</option>
            {FUELS.map((fuel) => (
              <option key={fuel} value={fuel}>
                {fuelLabels[fuel]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-menjac" className={labelClass}>
            Menjač
          </label>
          <select
            id="filter-menjac"
            name={FILTER_PARAM_KEYS.gearbox}
            defaultValue={filters.gearbox ?? ""}
            className={inputClass}
          >
            <option value="">Svi menjači</option>
            {GEARBOXES.map((gearbox) => (
              <option key={gearbox} value={gearbox}>
                {gearboxLabels[gearbox]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-karoserija" className={labelClass}>
            Karoserija
          </label>
          <select
            id="filter-karoserija"
            name={FILTER_PARAM_KEYS.body}
            defaultValue={filters.body ?? ""}
            className={inputClass}
          >
            <option value="">Sve karoserije</option>
            {BODIES.map((body) => (
              <option key={body} value={body}>
                {bodyLabels[body]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-od" className={labelClass}>
            Godište od
          </label>
          <select
            id="filter-od"
            name={FILTER_PARAM_KEYS.minYear}
            defaultValue={filters.minYear !== undefined ? String(filters.minYear) : ""}
            className={inputClass}
          >
            <option value="">Bilo koje</option>
            {minYearChoices.map((year) => (
              <option key={year} value={year}>
                {year}.
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-do-godine" className={labelClass}>
            Godište do
          </label>
          <select
            id="filter-do-godine"
            name={FILTER_PARAM_KEYS.maxYear}
            defaultValue={filters.maxYear !== undefined ? String(filters.maxYear) : ""}
            className={inputClass}
          >
            <option value="">Bilo koje</option>
            {maxYearChoices.map((year) => (
              <option key={year} value={year}>
                {year}.
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-line/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl text-xs leading-5 text-muted">
          U budžet ulazi automobil čija je <strong className="font-semibold text-ink">medijana cene</strong>{" "}
          za godište unutar budžeta. Za svaku varijantu prikazujemo najnovije godište koje
          zadovoljava filtere, a zatim rangiramo po izabranom stilu.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/#rezultati" className={secondaryButtonClass}>
            Poništi
          </Link>
          <button type="submit" className={primaryButtonClass}>
            Prikaži rangiranu listu
            <span aria-hidden>→</span>
          </button>
        </div>
      </div>
    </form>
  );
}
