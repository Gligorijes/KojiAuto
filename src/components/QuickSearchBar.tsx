import Link from "next/link";

export type QuickSearchExample = {
  label: string;
  query: string;
};

/** Prominent universal search bar: type anything, in any order. Pure GET form (works without JS). */
export function QuickSearchBar({
  initialQuery,
  recognized,
  suggestions,
  examples,
}: {
  initialQuery: string;
  recognized?: string[];
  suggestions: string[];
  examples: QuickSearchExample[];
}) {
  return (
    <section
      aria-label="Brza pretraga automobila"
      className="rounded-[28px] bg-forest p-5 text-white shadow-[0_24px_60px_-38px_rgba(19,37,30,0.8)] sm:p-6"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
        Brza pretraga — ukucajte šta god želite
      </p>
      <form
        method="get"
        action="/#rezultati"
        className="mt-3 flex flex-col gap-2.5 sm:flex-row"
        role="search"
      >
        <label htmlFor="quick-search" className="sr-only">
          Ukucajte marku, model, gorivo, godište, budžet ili stil
        </label>
        <input
          id="quick-search"
          name="q"
          type="search"
          list="quick-search-suggestions"
          defaultValue={initialQuery}
          autoComplete="off"
          enterKeyHint="search"
          placeholder="npr. golf dizel 2016 do 12000, auti 2000-2010 do 5000, karavan automatik…"
          className="min-w-0 flex-1 rounded-2xl border border-white/15 bg-white px-4 py-3.5 text-[15px] text-ink outline-none placeholder:text-muted/70 focus:border-white focus:ring-2 focus:ring-white/40"
        />
        <datalist id="quick-search-suggestions">
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-ember px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#bf4d21]"
        >
          Nađi auto
          <span aria-hidden>→</span>
        </button>
      </form>

      {recognized && recognized.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-white/60">Prepoznato iz upita:</span>
          {recognized.map((item) => (
            <span
              key={item}
              className="rounded-full bg-white/10 px-2.5 py-1 font-medium text-white/90 ring-1 ring-white/10"
            >
              {item}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-white/60">Brzi upiti:</span>
        {examples.map((example) => (
          <Link
            key={example.query}
            href={`/?q=${encodeURIComponent(example.query)}#rezultati`}
            className="rounded-full border border-white/15 px-3 py-1.5 font-medium text-white/85 transition-colors hover:border-white/40 hover:bg-white/10 hover:text-white"
          >
            {example.label}
          </Link>
        ))}
      </div>

      <p className="mt-3 text-[11px] leading-5 text-white/55">
        Marka, model, motor, gorivo, menjač, karoserija, godište ili raspon godišta (npr.
        2000-2010), budžet i stil — sve u jednoj liniji, bilo kojim redom. Ako nešto ne prepoznamo
        ili nema poklapanja, pokazaćemo rezultate za ono što smo razumeli umesto prazne strane.
      </p>
    </section>
  );
}
