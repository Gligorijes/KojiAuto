"use client";

import { useActionState, useEffect, useState } from "react";
import { importPricesCsvAction } from "@/actions/admin-prices";
import { ActionMessage } from "@/components/form/ActionMessage";
import { SubmitButton } from "@/components/form/SubmitButton";
import { secondaryButtonClass } from "@/components/form/styles";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";
import { parseCsv } from "@/lib/csv";
import {
  MAX_PRICE_CSV_CHARS,
  MAX_PRICE_CSV_ROWS,
  PRICE_CSV_COLUMNS,
  PRICE_CSV_OPTIONAL_COLUMNS,
  type PriceCsvField,
} from "@/lib/price-csv";

const TARGETS: Array<{ key: PriceCsvField | "region"; label: string; required: boolean }> = [
  ...PRICE_CSV_COLUMNS.map((column) => ({ key: column, label: column, required: true })),
  ...PRICE_CSV_OPTIONAL_COLUMNS.map((column) => ({ key: column, label: column, required: false })),
];

const FIELD_DESCRIPTIONS: Record<string, string> = {
  variantId: "ID varijante iz baze",
  modelYear: "godište (ceo broj)",
  minEur: "minimalna cena u €",
  medianEur: "medijana cene u €",
  maxEur: "maksimalna cena u €",
  adsCount: "broj oglasa",
  source: "naziv izvora",
  sourceUrl: "URL izvora (obavezno)",
  date: "datum YYYY-MM-DD",
  region: "region (opciono)",
};

type Mapping = Record<string, string>;

function guessMapping(headers: string[]): Mapping {
  const mapping: Mapping = {};
  for (const target of TARGETS) {
    const match = headers.find((header) => header.trim().toLowerCase() === target.key.toLowerCase());
    mapping[target.key] = match ?? "";
  }
  return mapping;
}

function cellValue(cells: string[], headers: string[], mapping: Mapping, target: string): string {
  const source = mapping[target];
  if (!source) return "";
  const index = headers.findIndex((header) => header.trim().toLowerCase() === source.trim().toLowerCase());
  return index === -1 ? "" : (cells[index] ?? "");
}

export function CsvImportWizard() {
  const [state, formAction, pending] = useActionState(importPricesCsvAction, INITIAL_ACTION_STATE);
  const [fileName, setFileName] = useState<string | null>(null);
  const [csvText, setCsvText] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [dataRows, setDataRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Mapping>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [uploadKey, setUploadKey] = useState(0);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  async function handleFile(file: File | undefined): Promise<void> {
    setLocalError(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setLocalError("Izaberite fajl sa .csv ekstenzijom.");
      return;
    }
    if (file.size > 512 * 1024) {
      setLocalError("CSV fajl je prevelik (najviše 512 KB).");
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setLocalError("CSV fajl nije moguće pročitati.");
      return;
    }
    if (text.length > MAX_PRICE_CSV_CHARS) {
      setLocalError("CSV fajl je prevelik (najviše 512 KB).");
      return;
    }
    let rows: string[][];
    try {
      rows = parseCsv(text);
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "CSV nije moguće pročitati.");
      return;
    }
    if (rows.length < 2) {
      setLocalError("CSV mora imati zaglavlje i bar jedan red sa cenom.");
      return;
    }
    const headerRow = rows[0] ?? [];
    const bodyRows = rows.slice(1);
    if (bodyRows.length > MAX_PRICE_CSV_ROWS) {
      setLocalError(`CSV može imati najviše ${MAX_PRICE_CSV_ROWS} redova, a ima ${bodyRows.length}.`);
      return;
    }
    setFileName(file.name);
    setCsvText(text);
    setHeaders(headerRow.map((header) => header.trim()));
    setDataRows(bodyRows);
    setMapping(guessMapping(headerRow.map((header) => header.trim())));
  }

  function resetWizard(): void {
    setFileName(null);
    setCsvText("");
    setHeaders([]);
    setDataRows([]);
    setMapping({});
    setLocalError(null);
    setUploadKey((key) => key + 1);
  }

  const requiredMapped = TARGETS.filter((target) => target.required).every(
    (target) => mapping[target.key] && mapping[target.key] !== "",
  );
  const mappedTargets = TARGETS.filter((target) => mapping[target.key]);
  const previewRows = dataRows.slice(0, 5);
  const cleanMapping: Mapping = {};
  for (const target of TARGETS) {
    if (mapping[target.key]) cleanMapping[target.key] = mapping[target.key]!;
  }

  if (state.status === "success" && fileName) {
    return (
      <div className="mt-5 space-y-4">
        <ActionMessage state={state} />
        <button type="button" onClick={resetWizard} className={secondaryButtonClass}>
          Započni novi uvoz
        </button>
      </div>
    );
  }

  return (
    <div className="mt-5" data-csv-wizard data-hydrated={hydrated ? "true" : "false"}>
      {state.status === "error" ? <ActionMessage state={state} className="mb-4" /> : null}
      {localError ? (
        <div
          role="alert"
          className="mb-4 rounded-2xl border border-[#efc1ad] bg-[#fdf1eb] px-4 py-3 text-sm font-semibold text-[#8a2f13]"
        >
          {localError}
        </div>
      ) : null}

      {!fileName ? (
        <div>
          <label htmlFor="csv-file" className="block text-sm font-semibold text-ink">
            CSV fajl
          </label>
          <input
            key={uploadKey}
            id="csv-file"
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => void handleFile(event.target.files?.[0])}
            className="mt-1.5 block w-full cursor-pointer rounded-xl border border-dashed border-line bg-paper/50 px-3.5 py-3 text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-forest file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-moss"
          />
          <p className="mt-1.5 text-xs leading-5 text-muted">
            Prvo izaberite fajl, zatim proverite mapiranje kolona i pregled prvih redova pre uvoza.
            Najviše 500 redova i 512 KB. Ako bilo koji red ima grešku, ništa se ne upisuje u bazu.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-paper/70 px-4 py-3 text-xs">
            <span className="text-muted">
              Fajl: <strong className="font-semibold text-ink">{fileName}</strong> ·{" "}
              {dataRows.length} redova za uvoz
            </span>
            <button type="button" onClick={resetWizard} className="font-semibold text-moss hover:text-forest">
              Promeni fajl
            </button>
          </div>

          <div>
            <p className="text-sm font-semibold text-ink">1. Poveži kolone iz CSV-a sa poljima</p>
            <p className="mt-1 text-xs leading-5 text-muted">
              Automatski smo povezali kolone koje se isto zovu. Promenite mapiranje ako se zaglavlje
              u vašem fajlu razlikuje.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TARGETS.map((target) => (
                <label key={target.key} className="block">
                  <span className="block text-xs font-semibold text-ink">
                    {target.label}
                    {target.required ? (
                      <span className="ml-1 text-ember" aria-hidden>
                        *
                      </span>
                    ) : (
                      <span className="ml-1 font-normal text-muted">(opciono)</span>
                    )}
                    <span className="block text-[11px] font-normal text-muted">
                      {FIELD_DESCRIPTIONS[target.key]}
                    </span>
                  </span>
                  <select
                    aria-label={`Mapiranje kolone ${target.label}`}
                    value={mapping[target.key] ?? ""}
                    onChange={(event) =>
                      setMapping((current) => ({ ...current, [target.key]: event.target.value }))
                    }
                    className="mt-1 block w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-moss focus:ring-2 focus:ring-moss/20"
                  >
                    <option value="">
                      {target.required ? "— izaberite kolonu —" : "— nije mapirano —"}
                    </option>
                    {headers.map((header) => (
                      <option key={header} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-ink">
              2. Pregled prvih {previewRows.length} od {dataRows.length} redova
            </p>
            <div className="mt-2 overflow-x-auto rounded-2xl border border-line">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead className="bg-paper/80 text-[10px] uppercase tracking-[0.08em] text-muted">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    {mappedTargets.map((target) => (
                      <th key={target.key} className="px-3 py-2">
                        {target.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, index) => (
                    <tr key={index} className="border-t border-line/70">
                      <td className="px-3 py-2 text-muted">{index + 2}</td>
                      {mappedTargets.map((target) => (
                        <td key={target.key} className="max-w-[220px] truncate px-3 py-2 text-ink/85">
                          {cellValue(row, headers, mapping, target.key) || "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!requiredMapped ? (
              <p className="mt-2 text-xs font-medium text-ember">
                Povežite sve obavezne kolone (označene zvezdicom) da biste omogućili uvoz.
              </p>
            ) : null}
          </div>

          <form action={formAction} className="border-t border-line/80 pt-4">
            <input type="hidden" name="csvText" value={csvText} />
            <input type="hidden" name="mapping" value={JSON.stringify(cleanMapping)} />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-muted">
                Uvoz je sve-ili-ništa. Cene se upisuju kao stvarne (<code>isDemo: false</code>) i
                moraju imati URL izvora i datum koji nije u budućnosti.
              </p>
              <SubmitButton
                className="w-full sm:w-auto"
                pendingLabel="Uvozim cene…"
                disabled={!requiredMapped || pending}
              >
                Uvezi {dataRows.length} {dataRows.length === 1 ? "cenu" : dataRows.length <= 4 ? "cene" : "cena"}
              </SubmitButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
