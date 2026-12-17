"use server";

import { redirect } from "next/navigation";
import { errorState, type ActionState } from "@/lib/action-state";
import { logAudit } from "@/lib/audit";
import { clearAdminSessionCookie, getAdminSession, setAdminSessionCookie } from "@/lib/auth";
import { verifyDummyPassword, verifyPassword, verifyTotpCode } from "@/lib/auth-token";
import { plural } from "@/lib/format";
import { rawFormValue } from "@/lib/forms";
import { prisma } from "@/lib/prisma";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function loginAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = rawFormValue(formData, "email").trim().toLowerCase();
  const password = rawFormValue(formData, "password");
  const code = rawFormValue(formData, "code").trim();

  if (!email || !password) {
    return errorState("Unesite email i lozinku.");
  }

  const user = await prisma.adminUser.findUnique({ where: { email } });
  if (!user || !user.active) {
    verifyDummyPassword(password);
    return errorState("Pogrešna email adresa ili lozinka.");
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
    const minutes = Math.max(1, Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60_000));
    return errorState(
      `Previše neuspešnih pokušaja. Nalog je privremeno zaključan još ${plural(minutes, {
        one: "minut",
        few: "minuta",
        many: "minuta",
      })}.`,
    );
  }

  const passwordOk = verifyPassword(password, user.passwordHash);
  let failureMessage: string | null = null;

  if (!passwordOk) {
    failureMessage = "Pogrešna email adresa ili lozinka.";
  } else if (user.totpEnabled) {
    if (!code) {
      failureMessage = "Unesite 6-cifreni kod iz aplikacije za dvofaktorsku prijavu.";
    } else if (!user.totpSecret || !verifyTotpCode(user.totpSecret, code, now.getTime())) {
      failureMessage = "Kod za dvofaktorsku prijavu nije ispravan.";
    }
  }

  if (failureMessage) {
    const attempts = user.failedLoginAttempts + 1;
    const shouldLock = attempts >= MAX_FAILED_ATTEMPTS;
    await prisma.adminUser.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: shouldLock ? 0 : attempts,
        lockedUntil: shouldLock ? new Date(now.getTime() + LOCK_MINUTES * 60_000) : null,
      },
    });

    if (shouldLock) {
      await logAudit({
        actor: { id: user.id, email },
        action: "auth.lock",
        entityType: "admin_user",
        entityId: user.id,
        summary: `Nalog je zaključan na ${LOCK_MINUTES} minuta nakon ${MAX_FAILED_ATTEMPTS} neuspešnih pokušaja prijave.`,
      });
      return errorState(
        `Previše neuspešnih pokušaja. Nalog je privremeno zaključan na ${LOCK_MINUTES} minuta.`,
      );
    }
    return errorState(failureMessage);
  }

  await prisma.adminUser.update({
    where: { id: user.id },
    data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: now },
  });

  await setAdminSessionCookie(user.id, user.sessionVersion);
  await logAudit({
    actor: { id: user.id, email },
    action: "auth.login",
    entityType: "admin_user",
    entityId: user.id,
    summary: "Uspešna prijava u administraciju.",
  });

  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  const session = await getAdminSession();
  if (session) {
    await logAudit({
      actor: session.user,
      action: "auth.logout",
      entityType: "admin_user",
      entityId: session.user.id,
      summary: "Odjava iz administracije.",
    });
  }
  await clearAdminSessionCookie();
  redirect("/admin/prijava");
}
