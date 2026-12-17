"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { formText } from "@/lib/forms";
import {
  createSavedSearch,
  deleteSavedSearchByToken,
  filtersFromQuery,
  sendSavedSearchTest,
} from "@/lib/saved-searches";
import { savedSearchEmailSchema } from "@/lib/validation";

export async function createSavedSearchAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = formText(formData, "email");
  const query = formText(formData, "query");

  const parsedEmail = savedSearchEmailSchema.safeParse(email);
  if (!parsedEmail.success) {
    return errorState("Unesite ispravan email.", {
      fieldErrors: {
        email: parsedEmail.error.issues[0]?.message ?? "Unesite ispravan email.",
      },
      values: { email },
    });
  }

  const filters = filtersFromQuery(query);
  const saved = await createSavedSearch({ email: parsedEmail.data, filters });

  return successState(
    "Pretraga je sačuvana. Poslali smo vam email sa potvrdom i linkom za upravljanje pretragom.",
    { links: [{ href: `/pretrage/${saved.token}`, label: "Otvori sačuvanu pretragu" }] },
  );
}

export async function sendSavedSearchTestAction(formData: FormData): Promise<void> {
  const token = formText(formData, "token");
  if (!token) return;
  await sendSavedSearchTest(token);
  revalidatePath("/", "layout");
  redirect(`/pretrage/${token}?test=1`);
}

export async function deleteSavedSearchAction(formData: FormData): Promise<void> {
  const token = formText(formData, "token");
  if (!token) return;
  await deleteSavedSearchByToken(token);
  redirect("/pretrage/obrisano");
}
