"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { logAudit } from "@/lib/audit";
import {
  requireAdmin,
  requirePermission,
  setAdminSessionCookie,
} from "@/lib/auth";
import {
  generateTotpSecret,
  hashPassword,
  verifyPassword,
  verifyTotpCode,
} from "@/lib/auth-token";
import { fieldErrorsFromZod, formText, rawFormValue } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { adminPasswordSchema, adminUserCreateSchema } from "@/lib/validation";

/* --------------------------------- profile -------------------------------- */

export async function changeOwnPasswordAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin();

  const currentPassword = rawFormValue(formData, "currentPassword");
  const newPassword = rawFormValue(formData, "newPassword");
  const confirmPassword = rawFormValue(formData, "confirmPassword");

  const user = await prisma.adminUser.findUnique({ where: { id: session.user.id } });
  if (!user) return errorState("Nalog više ne postoji.");

  if (!verifyPassword(currentPassword, user.passwordHash)) {
    return errorState("Trenutna lozinka nije ispravna.", {
      fieldErrors: { currentPassword: "Trenutna lozinka nije ispravna." },
    });
  }

  const parsed = adminPasswordSchema.safeParse(newPassword);
  if (!parsed.success) {
    return errorState("Nova lozinka nije ispravna.", {
      fieldErrors: {
        newPassword: parsed.error.issues[0]?.message ?? "Lozinka nije ispravna.",
      },
    });
  }
  if (newPassword !== confirmPassword) {
    return errorState("Potvrda lozinke se ne poklapa.", {
      fieldErrors: { confirmPassword: "Lozinke se ne poklapaju." },
    });
  }

  const newVersion = user.sessionVersion + 1;
  await prisma.adminUser.update({
    where: { id: user.id },
    data: { passwordHash: hashPassword(newPassword), sessionVersion: newVersion },
  });
  await setAdminSessionCookie(user.id, newVersion);

  await logAudit({
    actor: session.user,
    action: "admin_user.password_change",
    entityType: "admin_user",
    entityId: user.id,
    summary: "Korisnik je promenio sopstvenu lozinku.",
  });

  return successState("Lozinka je promenjena. Ostale aktivne sesije su odjavljene.");
}

export async function startTotpSetupAction(): Promise<void> {
  const session = await requireAdmin();
  const user = await prisma.adminUser.findUnique({ where: { id: session.user.id } });
  if (!user || user.totpEnabled) redirect("/admin/profil");

  const secret = generateTotpSecret();
  await prisma.adminUser.update({
    where: { id: user.id },
    data: { totpSecret: secret, totpEnabled: false },
  });
  await logAudit({
    actor: session.user,
    action: "admin_user.totp_setup_started",
    entityType: "admin_user",
    entityId: user.id,
    summary: "Započeto podešavanje dvofaktorske prijave (2FA).",
  });
  redirect("/admin/profil");
}

export async function verifyTotpSetupAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin();
  const code = formText(formData, "code");
  const user = await prisma.adminUser.findUnique({ where: { id: session.user.id } });
  if (!user || !user.totpSecret) {
    return errorState("Prvo pokrenite podešavanje 2FA.");
  }
  if (user.totpEnabled) {
    return successState("Dvofaktorska prijava je već uključena.");
  }
  if (!verifyTotpCode(user.totpSecret, code)) {
    return errorState("Kod nije ispravan. Proverite vreme na telefonu i pokušajte ponovo.", {
      fieldErrors: { code: "Unesite ispravan 6-cifreni kod iz authenticator aplikacije." },
    });
  }

  await prisma.adminUser.update({
    where: { id: user.id },
    data: { totpEnabled: true },
  });

  await logAudit({
    actor: session.user,
    action: "admin_user.totp_enabled",
    entityType: "admin_user",
    entityId: user.id,
    summary: "Uključena dvofaktorska prijava (TOTP).",
  });

  revalidatePath("/admin/profil");
  return successState("Dvofaktorska prijava je uključena. Pri sledećoj prijavi tražićemo i kod iz aplikacije.");
}

export async function disableTotpAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin();
  const password = rawFormValue(formData, "password");
  const user = await prisma.adminUser.findUnique({ where: { id: session.user.id } });
  if (!user) return errorState("Nalog više ne postoji.");

  if (!verifyPassword(password, user.passwordHash)) {
    return errorState("Lozinka nije ispravna.", {
      fieldErrors: { password: "Pogrešna lozinka." },
    });
  }
  if (!user.totpEnabled && !user.totpSecret) {
    return successState("Dvofaktorska prijava već nije uključena.");
  }

  const newVersion = user.sessionVersion + 1;
  await prisma.adminUser.update({
    where: { id: user.id },
    data: { totpEnabled: false, totpSecret: null, sessionVersion: newVersion },
  });
  await setAdminSessionCookie(user.id, newVersion);

  await logAudit({
    actor: session.user,
    action: "admin_user.totp_disabled",
    entityType: "admin_user",
    entityId: user.id,
    summary: "Isključena dvofaktorska prijava (TOTP).",
  });

  revalidatePath("/admin/profil");
  return successState("Dvofaktorska prijava je isključena.");
}

/* ------------------------------ user management ---------------------------- */

export async function createAdminUserAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("users");

  const values = {
    email: formText(formData, "email"),
    name: formText(formData, "name"),
    role: formText(formData, "role"),
  };

  const parsed = adminUserCreateSchema.safeParse({
    email: values.email,
    name: values.name,
    role: values.role,
    password: rawFormValue(formData, "password"),
  });

  if (!parsed.success) {
    return errorState("Proverite polja označena crvenom bojom.", {
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const existing = await prisma.adminUser.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return errorState("Nalog sa ovom email adresom već postoji.", {
      fieldErrors: { email: "Email adresa je već zauzeta." },
      values,
    });
  }

  const created = await prisma.adminUser.create({
    data: {
      email,
      name: parsed.data.name,
      role: parsed.data.role,
      passwordHash: hashPassword(parsed.data.password),
    },
    select: { id: true },
  });

  await logAudit({
    actor: session.user,
    action: "admin_user.create",
    entityType: "admin_user",
    entityId: created.id,
    summary: `Kreiran administratorski nalog ${email} sa rolom „${parsed.data.role}“.`,
  });

  revalidatePath("/admin/nalozi");
  return successState(`Nalog ${email} je kreiran. Podelite početnu lozinku bezbednim kanalom.`);
}

export async function setAdminUserActiveAction(formData: FormData): Promise<void> {
  const session = await requirePermission("users");

  const userId = formText(formData, "userId");
  const active = formText(formData, "active") === "true";
  if (!userId) return;

  const target = await prisma.adminUser.findUnique({ where: { id: userId } });
  if (!target) return;

  if (!active) {
    if (target.id === session.user.id) {
      redirect("/admin/nalozi?greska=ne-mozete-sebe");
    }
    if (target.role === "admin" && target.active) {
      const activeAdmins = await prisma.adminUser.count({ where: { role: "admin", active: true } });
      if (activeAdmins <= 1) redirect("/admin/nalozi?greska=poslednji-admin");
    }
  }

  await prisma.adminUser.update({
    where: { id: target.id },
    data: active
      ? { active: true }
      : { active: false, sessionVersion: target.sessionVersion + 1 },
  });

  await logAudit({
    actor: session.user,
    action: active ? "admin_user.activate" : "admin_user.deactivate",
    entityType: "admin_user",
    entityId: target.id,
    summary: `${active ? "Aktiviran" : "Deaktiviran"} nalog ${target.email}.`,
  });

  revalidatePath("/admin/nalozi");
}

export async function deleteAdminUserAction(formData: FormData): Promise<void> {
  const session = await requirePermission("users");

  const userId = formText(formData, "userId");
  if (!userId) return;

  const target = await prisma.adminUser.findUnique({ where: { id: userId } });
  if (!target) return;

  if (target.id === session.user.id) {
    redirect("/admin/nalozi?greska=ne-mozete-sebe");
  }
  if (target.role === "admin" && target.active) {
    const activeAdmins = await prisma.adminUser.count({ where: { role: "admin", active: true } });
    if (activeAdmins <= 1) redirect("/admin/nalozi?greska=poslednji-admin");
  }

  await prisma.adminUser.delete({ where: { id: target.id } });

  await logAudit({
    actor: session.user,
    action: "admin_user.delete",
    entityType: "admin_user",
    entityId: target.id,
    summary: `Obrisan administratorski nalog ${target.email} (rola ${target.role}).`,
    details: { email: target.email, role: target.role, name: target.name },
  });

  revalidatePath("/admin/nalozi");
}

export async function resetAdminUserTotpAction(formData: FormData): Promise<void> {
  const session = await requirePermission("users");

  const userId = formText(formData, "userId");
  if (!userId) return;

  const target = await prisma.adminUser.findUnique({ where: { id: userId } });
  if (!target) return;

  await prisma.adminUser.update({
    where: { id: target.id },
    data: {
      totpEnabled: false,
      totpSecret: null,
      sessionVersion: target.sessionVersion + 1,
    },
  });

  await logAudit({
    actor: session.user,
    action: "admin_user.totp_reset",
    entityType: "admin_user",
    entityId: target.id,
    summary: `Administrator je resetovao 2FA za nalog ${target.email}.`,
  });

  revalidatePath("/admin/nalozi");
  redirect("/admin/nalozi?poruka=2fa");
}

export async function resetAdminUserPasswordAction(formData: FormData): Promise<void> {
  const session = await requirePermission("users");

  const userId = formText(formData, "userId");
  const newPassword = rawFormValue(formData, "newPassword");
  if (!userId) return;

  const parsed = adminPasswordSchema.safeParse(newPassword);
  if (!parsed.success) {
    redirect("/admin/nalozi?greska=lozinka");
  }

  const target = await prisma.adminUser.findUnique({ where: { id: userId } });
  if (!target) return;

  const newVersion = target.sessionVersion + 1;
  await prisma.adminUser.update({
    where: { id: target.id },
    data: {
      passwordHash: hashPassword(parsed.data),
      sessionVersion: newVersion,
      failedLoginAttempts: 0,
      lockedUntil: null,
    },
  });

  if (target.id === session.user.id) {
    await setAdminSessionCookie(target.id, newVersion);
  }

  await logAudit({
    actor: session.user,
    action: "admin_user.password_reset",
    entityType: "admin_user",
    entityId: target.id,
    summary: `Administrator je postavio novu lozinku za nalog ${target.email}.`,
  });

  revalidatePath("/admin/nalozi");
  redirect("/admin/nalozi?poruka=lozinka");
}
