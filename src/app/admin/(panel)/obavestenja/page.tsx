import type { Metadata } from "next";
import Link from "next/link";
import { checkSavedSearchesAction, retryOutboxEmailAction } from "@/actions/admin-ops";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { requirePermission } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { describeFilters, filtersFromQuery } from "@/lib/saved-searches";

export const metadata: Metadata = {
  title: "Obaveštenja i emailovi — administracija",
};

type PageSearchParams = {
  provereno?: string | string[];
  obavesteno?: string | string[];
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const KIND_LABELS: Record<string, string> = {
  review_verification: "Verifikacija osvrta",
  review_approved: "Osvrt odobren",
  saved_search: "Sačuvana pretraga — potvrda",
  saved_search_test: "Sačuvana pretraga — probno",
  saved_search_match: "Sačuvana pretraga — promena",
};

function statusClass(status: string): string {
  if (status === "sent") return "bg-mint text-forest ring-[#b7d6c6]";
  if (status === "logged") return "bg-amber-soft text-ink ring-[#e6c88f]";
  if (status === "failed") return "bg-[#fbe3d6] text-[#9a3412] ring-[#f2c3ad]";
  return "bg-paper text-muted ring-line";
}

function statusLabel(status: string): string {
  if (status === "sent") return "Poslato";
  if (status === "logged") return "Zabeleženo (dev outbox)";
  if (status === "failed") return "Neuspešno";
  return "Na čekanju";
}

const dateTimeFormatter = new Intl.DateTimeFormat("sr-RS", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function AdminOutboxPage({
  searchParams,
}: {
  searchParams: Promise<PageSearchParams>;
}) {
  await requirePermission("outbox");
  const raw = await searchParams;
  const checked = firstParam(raw.provereno);
  const notified = firstParam(raw.obavesteno);
  const providerReady = Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim());

  const [emails, activeSearchCount, totalSearchCount, searches] = await Promise.all([
    prisma.emailOutbox.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 60 }),
    prisma.savedSearch.count({ where: { unsubscribedAt: null } }),
    prisma.savedSearch.count(),
    prisma.savedSearch.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 15,
    }),
  ]);

  return (
    <div className="space-y-7">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
          Administracija
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Obaveštenja i emailovi
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Outbox beleži sve emailove: verifikaciju vlasnika, obaveštenja o odobrenim osvrtima i
          obaveštenja za sačuvane pretrage. Ako <code>RESEND_API_KEY</code> i{" "}
          <code>EMAIL_FROM</code> nisu podešeni, emailovi se ne šalju spolja već ostaju ovde sa
          statusom „Zabeleženo (dev outbox)“ — ceo tok je i dalje moguće testirati.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span
            className={`rounded-full px-3 py-1 font-semibold ring-1 ${
              providerReady
                ? "bg-mint text-forest ring-[#b7d6c6]"
                : "bg-amber-soft text-ink ring-[#e6c88f]"
            }`}
          >
            {providerReady ? "Resend je povezan — emailovi se stvarno šalju" : "Razvojni režim — emailovi se samo beleže"}
          </span>
          <span className="rounded-full bg-paper px-3 py-1 font-semibold text-muted ring-1 ring-line">
            Aktivnih sačuvanih pretraga: {activeSearchCount} / {totalSearchCount}
          </span>
        </div>
      </div>

      {checked !== undefined ? (
        <div
          role="status"
          className="rounded-2xl border border-[#b7d6c6] bg-mint/70 px-4 py-3 text-sm font-semibold text-forest"
        >
          Provereno sačuvanih pretraga: {checked}. Poslato obaveštenja: {notified ?? "0"}.
        </div>
      ) : null}

      <section className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
              Sačuvane pretrage
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">
              Obaveštenja se automatski proveravaju nakon svakog unosa/brisanja cene i CSV uvoza.
              Možete pokrenuti proveru i ručno, ili zakazati <code>GET /api/cron/notifications</code>{" "}
              sa <code>Authorization: Bearer CRON_SECRET</code>.
            </p>
          </div>
          <form action={checkSavedSearchesAction} className="shrink-0">
            <button type="submit" className={primaryButtonClass}>
              Proveri sačuvane pretrage sada
            </button>
          </form>
        </div>

        {searches.length > 0 ? (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead className="bg-paper/80 text-[10px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="px-3 py-2.5">Filteri</th>
                  <th className="px-3 py-2.5">Rezultata</th>
                  <th className="px-3 py-2.5">Poslednja provera</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Link</th>
                </tr>
              </thead>
              <tbody>
                {searches.map((saved) => (
                  <tr key={saved.id} className="border-t border-line/70 align-top">
                    <td className="px-3 py-2.5 text-ink">
                      {saved.email}
                      <span className="block text-[11px] text-muted">
                        sačuvano {formatDate(saved.createdAt)}
                      </span>
                    </td>
                    <td className="max-w-[280px] px-3 py-2.5 text-muted">
                      {describeFilters(filtersFromQuery(saved.query))}
                    </td>
                    <td className="px-3 py-2.5 text-ink">{saved.lastResultCount}</td>
                    <td className="px-3 py-2.5 text-muted">
                      {saved.lastCheckedAt ? formatDate(saved.lastCheckedAt) : "—"}
                      {saved.lastNotifiedAt ? (
                        <span className="block text-[11px]">
                          obaveštenje {formatDate(saved.lastNotifiedAt)}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                          saved.unsubscribedAt
                            ? "bg-paper text-muted ring-line"
                            : "bg-mint text-forest ring-[#b7d6c6]"
                        }`}
                      >
                        {saved.unsubscribedAt ? "Odjavljena" : "Aktivna"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/pretrage/${saved.token}`}
                        className="font-semibold text-moss hover:text-forest"
                      >
                        Upravljaj →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">Još nema sačuvanih pretraga.</p>
        )}
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Email outbox (poslednjih {emails.length})
        </h2>
        {emails.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-muted">
            Outbox je prazan. Emailovi se pojavljuju kada korisnik pošalje osvrt sa email adresom,
            kada se osvrt odobri ili kada se sačuva pretraga.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {emails.map((email) => (
              <article key={email.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${statusClass(email.status)}`}
                      >
                        {statusLabel(email.status)}
                      </span>
                      <span className="rounded-full bg-paper px-2.5 py-0.5 text-[11px] font-medium text-muted ring-1 ring-line">
                        {KIND_LABELS[email.kind] ?? email.kind}
                      </span>
                      <span className="text-[11px] text-muted">
                        {dateTimeFormatter.format(email.createdAt)} · pokušaji: {email.attempts}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-ink">{email.subject}</p>
                    <p className="mt-0.5 break-all text-xs text-muted">Za: {email.to}</p>
                    {email.error ? (
                      <p className="mt-1 text-xs leading-5 text-[#9a3412]">Greška: {email.error}</p>
                    ) : null}
                  </div>
                  {email.status !== "sent" ? (
                    <form action={retryOutboxEmailAction} className="shrink-0">
                      <input type="hidden" name="emailId" value={email.id} />
                      <button type="submit" className={`${secondaryButtonClass} !px-4 !py-2 !text-xs`}>
                        Ponovi slanje
                      </button>
                    </form>
                  ) : null}
                </div>
                <details className="mt-2 text-xs text-muted">
                  <summary className="cursor-pointer font-semibold text-moss">Sadržaj emaila</summary>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-xl bg-paper px-3 py-2 text-[11px] leading-5 text-ink/80">
                    {email.text}
                  </pre>
                </details>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
