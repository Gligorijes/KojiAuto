import type { Metadata } from "next";
import QRCode from "qrcode";
import { redirect } from "next/navigation";
import { startTotpSetupAction } from "@/actions/admin-users";
import {
  ChangePasswordForm,
  TotpDisableForm,
  TotpVerifyForm,
} from "@/components/admin/ProfileForms";
import { primaryButtonClass } from "@/components/form/styles";
import { requireAdmin } from "@/lib/auth";
import { buildOtpauthUri } from "@/lib/auth-token";
import type { AdminRole } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { adminRoleDescriptions, adminRoleLabel } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Moj profil — administracija",
};

export default async function AdminProfilePage() {
  const session = await requireAdmin();
  const user = await prisma.adminUser.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/admin/prijava");

  const role = user.role as AdminRole;
  const pendingSetup = Boolean(user.totpSecret) && !user.totpEnabled;
  const otpauthUri =
    pendingSetup && user.totpSecret
      ? buildOtpauthUri({ secret: user.totpSecret, accountName: user.email })
      : null;
  const qrDataUrl = otpauthUri
    ? await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 })
    : null;

  return (
    <div className="space-y-7">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
          Administracija
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Moj profil i bezbednost
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Upravljajte svojom lozinkom i dvofaktorskom prijavom (2FA). Promena lozinke ili
          isključivanje 2FA odjavljuje sve ostale aktivne sesije ovog naloga.
        </p>
      </div>

      <section className="rounded-[24px] border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-display text-xl font-bold text-ink">{user.name}</p>
            <p className="mt-1 text-sm text-muted">{user.email}</p>
          </div>
          <span className="rounded-full bg-mint px-3 py-1 text-xs font-semibold text-forest ring-1 ring-[#b7d6c6]">
            {adminRoleLabel(role)}
          </span>
        </div>
        <p className="mt-3 text-xs leading-5 text-muted">{adminRoleDescriptions[role]}</p>
        <p className="mt-2 text-xs text-muted">
          Poslednja prijava: {user.lastLoginAt ? formatDate(user.lastLoginAt) : "—"} · Nalog kreiran{" "}
          {formatDate(user.createdAt)}
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Lozinka</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
            Promena lozinke
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-muted">
            Koristite jedinstvenu lozinku od najmanje 8 znakova koja se ne koristi na drugim
            sajtovima.
          </p>
          <ChangePasswordForm />
        </section>

        <section className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">
                Dvofaktorska prijava
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">2FA (TOTP)</h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
                user.totpEnabled
                  ? "bg-mint text-forest ring-[#b7d6c6]"
                  : pendingSetup
                    ? "bg-amber-soft text-ink ring-[#e6c88f]"
                    : "bg-paper text-muted ring-line"
              }`}
            >
              {user.totpEnabled ? "Uključena" : pendingSetup ? "Čeka potvrdu" : "Isključena"}
            </span>
          </div>

          {user.totpEnabled ? (
            <>
              <p className="mt-2 text-sm leading-6 text-muted">
                Pri svakoj prijavi, pored email adrese i lozinke, tražićemo i 6-cifreni kod iz vaše
                authenticator aplikacije (Google Authenticator, Authy, 1Password, Microsoft
                Authenticator…). Ako izgubite uređaj, drugi glavni administrator može resetovati 2FA
                na stranici „Nalozi“.
              </p>
              <TotpDisableForm enabled />
            </>
          ) : pendingSetup ? (
            <>
              <p className="mt-2 text-sm leading-6 text-muted">
                Skenirajte QR kod u authenticator aplikaciji ili ručno unesite tajni ključ, a zatim
                upišite 6-cifreni kod koji aplikacija prikaže.
              </p>
              <div className="mt-4 flex flex-col gap-4 sm:flex-row">
                {qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt="QR kod za dodavanje KojiAuto naloga u authenticator aplikaciju"
                    width={180}
                    height={180}
                    className="h-[180px] w-[180px] shrink-0 rounded-2xl border border-line bg-white p-2"
                  />
                ) : null}
                <div className="min-w-0 text-xs leading-5 text-muted">
                  <p className="font-semibold text-ink">Tajni ključ (ručni unos):</p>
                  <code className="mt-1 block select-all break-all rounded-xl bg-paper px-3 py-2 font-mono text-[11px] text-ink">
                    {user.totpSecret}
                  </code>
                  <details className="mt-2">
                    <summary className="cursor-pointer font-semibold text-moss">
                      otpauth link (napredno)
                    </summary>
                    <code className="mt-1 block break-all text-[11px]">{otpauthUri}</code>
                  </details>
                </div>
              </div>
              <TotpVerifyForm />
              <details className="mt-4 text-xs text-muted">
                <summary className="cursor-pointer font-semibold">Otkaži podešavanje 2FA</summary>
                <TotpDisableForm enabled={false} />
              </details>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm leading-6 text-muted">
                2FA dodaje drugi korak prijavi: pored lozinke traži i jednokratni kod iz
                authenticator aplikacije. Preporučeno za sve administratorske naloge.
              </p>
              <form action={startTotpSetupAction} className="mt-4">
                <button type="submit" className={primaryButtonClass}>
                  Uključi 2FA (generiši ključ)
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
