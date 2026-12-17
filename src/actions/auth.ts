"use server";

import { redirect } from "next/navigation";
import { errorState, type ActionState } from "@/lib/action-state";
import { clearAdminSessionCookie, setAdminSessionCookie } from "@/lib/auth";
import { verifyAdminPassword } from "@/lib/auth-token";
import { rawFormValue } from "@/lib/forms";

export async function loginAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  const password = rawFormValue(formData, "password");

  if (password.length === 0) {
    return errorState("Unesite lozinku.");
  }
  if (!verifyAdminPassword(password)) {
    return errorState("Pogrešna lozinka. Pokušajte ponovo.");
  }

  await setAdminSessionCookie();
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await clearAdminSessionCookie();
  redirect("/admin/prijava");
}
