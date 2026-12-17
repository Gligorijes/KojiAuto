import type { Metadata } from "next";
import {
  deleteAdminUserAction,
  resetAdminUserPasswordAction,
  resetAdminUserTotpAction,
  setAdminUserActiveAction,
} from "@/actions/admin-users";
import { AdminUserCreateForm } from "@/components/admin/AdminUserCreateForm";
import {
  dangerButtonClass,
  secondaryButtonClass,
} from "@/components/form/styles";
import { requirePermission } from "@/lib/auth";
import type { AdminRole } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { adminRoleDescriptions, adminRoleLabel } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Nalozi — administracija",
};

type PageSearchParams = { poruka?: string | string[]; greska?: string | string[] };

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function roleBadgeClass(role: AdminRole): string {
  if (role === "admin") return "bg-forest text-white ring-forest";
  if (role === "editor") return "bg-mint text-forest ring-[#b7d6c6]";
  return "bg-amber-soft text-ink ring-[#e6c88f]";
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<PageSearchParams>;
}) {
  const session = await requirePermission("users");
  const raw = await searchParams;
  const messageKey = firstParam(raw.poruka);
  const errorKey = firstParam(raw.greska);

  const message =
    messageKey === "lozinka"
      ? "Nova lozinka je postavljena. Korisnik je odjavljen sa ostalih uređaja."
      : messageKey === "2fa"
        ? "2FA je resetovan. Korisnik može ponovo da podesi dvofaktorsku prijavu."
        : null;
  const errorMessage =
    errorKey === "ne-mozete-sebe"
      ? "Ne možete deaktivirati ili obrisati sopstveni nalog."
      : errorKey === "poslednji-admin"
        ? "Ne možete deaktivirati ili obrisati poslednjeg aktivnog glavnog administratora."
        : errorKey === "lozinka"
          ? "Nova lozinka mora imati najmanje 8 znakova."
          : null;

  const users = await prisma.adminUser.findMany({ orderBy: [{ createdAt: "asc" }] });

  return (
    <div className="space-y-7">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
          Administracija
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Administratorski nalozi
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          Kreirajte naloge sa različitim rolama, deaktivirajte pristup, resetujte lozinku ili 2FA.
          Svaka prijava i izmena se beleži u reviziji. Ne možete ukloniti sopstveni nalog niti
          poslednjeg aktivnog glavnog administratora.
        </p>
      </div>

      {message ? (
        <div
          role="status"
          className="rounded-2xl border border-[#b7d6c6] bg-mint/70 px-4 py-3 text-sm font-semibold text-forest"
        >
          {message}
        </div>
      ) : null}
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#efc1ad] bg-[#fdf1eb] px-4 py-3 text-sm font-semibold text-[#8a2f13]"
        >
          {errorMessage}
        </div>
      ) : null}

      <section className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Novi nalog</p>
        <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
          Dodaj administratora ili moderatora
        </h2>
        <AdminUserCreateForm />
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Svi nalozi ({users.length})
        </h2>
        <div className="mt-4 space-y-3">
          {users.map((user) => {
            const role = user.role as AdminRole;
            const isSelf = user.id === session.user.id;
            const locked = Boolean(user.lockedUntil && user.lockedUntil.getTime() > Date.now());
            return (
              <article
                key={user.id}
                className="rounded-[24px] border border-line bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-bold text-ink">{user.name}</h3>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ring-1 ${roleBadgeClass(role)}`}
                      >
                        {adminRoleLabel(role)}
                      </span>
                      {isSelf ? (
                        <span className="rounded-full bg-paper px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted ring-1 ring-line">
                          Vi
                        </span>
                      ) : null}
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
                          user.active
                            ? "bg-mint text-forest ring-[#b7d6c6]"
                            : "bg-[#fbe3d6] text-[#9a3412] ring-[#f2c3ad]"
                        }`}
                      >
                        {user.active ? "Aktivan" : "Deaktiviran"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
                          user.totpEnabled
                            ? "bg-mint text-forest ring-[#b7d6c6]"
                            : "bg-paper text-muted ring-line"
                        }`}
                      >
                        {user.totpEnabled ? "2FA uključena" : "2FA isključena"}
                      </span>
                      {locked ? (
                        <span className="rounded-full bg-[#fbe3d6] px-2.5 py-1 text-[11px] font-semibold text-[#9a3412] ring-1 ring-[#f2c3ad]">
                          Privremeno zaključan
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-muted">{user.email}</p>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      {adminRoleDescriptions[role]} · Poslednja prijava:{" "}
                      {user.lastLoginAt ? formatDate(user.lastLoginAt) : "—"}
                      {user.failedLoginAttempts > 0
                        ? ` · Neuspešni pokušaji: ${user.failedLoginAttempts}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    {!isSelf ? (
                      <form action={setAdminUserActiveAction}>
                        <input type="hidden" name="userId" value={user.id} />
                        <input type="hidden" name="active" value={user.active ? "false" : "true"} />
                        <button type="submit" className={`${secondaryButtonClass} !px-4 !py-2 !text-xs`}>
                          {user.active ? "Deaktiviraj" : "Aktiviraj"}
                        </button>
                      </form>
                    ) : null}
                    {(user.totpEnabled || user.totpSecret) && !isSelf ? (
                      <form action={resetAdminUserTotpAction}>
                        <input type="hidden" name="userId" value={user.id} />
                        <button type="submit" className={`${secondaryButtonClass} !px-4 !py-2 !text-xs`}>
                          Resetuj 2FA
                        </button>
                      </form>
                    ) : null}
                    {!isSelf ? (
                      <form action={deleteAdminUserAction}>
                        <input type="hidden" name="userId" value={user.id} />
                        <button type="submit" className={dangerButtonClass}>
                          Obriši nalog
                        </button>
                      </form>
                    ) : null}
                  </div>
                </div>

                <details className="mt-3 border-t border-line/70 pt-3 text-xs">
                  <summary className="cursor-pointer font-semibold text-moss">
                    Postavi novu lozinku
                  </summary>
                  <form
                    action={resetAdminUserPasswordAction}
                    className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
                  >
                    <input type="hidden" name="userId" value={user.id} />
                    <div className="w-full sm:max-w-xs">
                      <label
                        htmlFor={`reset-password-${user.id}`}
                        className="block text-xs font-semibold text-ink"
                      >
                        Nova lozinka (najmanje 8 znakova)
                      </label>
                      <input
                        id={`reset-password-${user.id}`}
                        name="newPassword"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        className="mt-1 block w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-moss focus:ring-2 focus:ring-moss/20"
                      />
                    </div>
                    <button type="submit" className={`${secondaryButtonClass} !px-4 !py-2 !text-xs`}>
                      Postavi lozinku
                    </button>
                  </form>
                  <p className="mt-2 text-[11px] leading-5 text-muted">
                    Postavljanjem nove lozinke odjavljujete sve sesije tog korisnika i uklanjate
                    eventualno privremeno zaključavanje naloga.
                  </p>
                </details>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
