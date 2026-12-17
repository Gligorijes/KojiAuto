"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import { retryOutboxEmail } from "@/lib/email";
import { formText } from "@/lib/forms";
import { runSavedSearchCheck } from "@/lib/saved-searches";

/** Re-runs all active saved searches and queues notification emails for changed results. */
export async function checkSavedSearchesAction(): Promise<void> {
  const session = await requirePermission("outbox");

  const result = await runSavedSearchCheck();

  await logAudit({
    actor: session.user,
    action: "saved_search.check",
    entityType: "saved_search",
    summary: `Provereno sačuvanih pretraga: ${result.checked}; poslato obaveštenja: ${result.notified}.`,
    details: result,
  });

  revalidatePath("/", "layout");
  redirect(`/admin/obavestenja?provereno=${result.checked}&obavesteno=${result.notified}`);
}

/** Retries delivery of one outbox email. */
export async function retryOutboxEmailAction(formData: FormData): Promise<void> {
  const session = await requirePermission("outbox");

  const id = formText(formData, "emailId");
  if (!id) return;

  await retryOutboxEmail(id);

  await logAudit({
    actor: session.user,
    action: "email.retry",
    entityType: "email_outbox",
    entityId: id,
    summary: "Ponovljen pokušaj slanja emaila iz outbox-a.",
  });

  revalidatePath("/admin/obavestenja");
}
