import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Revizija — administracija",
};

const dateTimeFormatter = new Intl.DateTimeFormat("sr-RS", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export default async function AdminAuditPage() {
  await requirePermission("audit");
  const logs = await prisma.auditLog.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 150,
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
          Administracija
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Revizija izmena
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Ko je, kada i šta menjao u administraciji: prijave i odjave, odluke o osvrtima i
          ispravkama, izmene vozila, varijanti, kvarova i cena, uvoz CSV-a, slanje emailova i
          upravljanje nalozima. Prikazano je najnovijih {logs.length} zapisa.
        </p>
      </div>

      {logs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-muted">
          Još nema zabeleženih administratorskih aktivnosti.
        </p>
      ) : (
        <div className="space-y-2.5">
          {logs.map((log) => (
            <article
              key={log.id}
              className="rounded-2xl border border-line bg-surface p-4"
            >
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-paper px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink ring-1 ring-line">
                      {log.action}
                    </span>
                    <span className="font-semibold text-ink">{log.actorEmail}</span>
                    <span className="text-muted">
                      · {log.entityType}
                      {log.entityId ? ` (${log.entityId})` : ""}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-6 text-ink/85">{log.summary}</p>
                </div>
                <time
                  dateTime={log.createdAt.toISOString()}
                  className="shrink-0 text-[11px] tabular-nums text-muted"
                >
                  {dateTimeFormatter.format(log.createdAt)}
                </time>
              </div>
              {log.details ? (
                <details className="mt-2 text-xs text-muted">
                  <summary className="cursor-pointer font-semibold text-moss">Detalji</summary>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-xl bg-paper px-3 py-2 text-[11px] leading-5 text-ink/80">
                    {log.details}
                  </pre>
                </details>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
