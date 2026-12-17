import { prisma } from "./prisma";

/**
 * Email delivery with a database outbox.
 * - If RESEND_API_KEY and EMAIL_FROM are set, mail is sent through Resend's HTTP API.
 * - Otherwise the message is stored in EmailOutbox with status "logged" (dev outbox),
 *   so verification/notification flows are fully testable without an external provider.
 * - Failed messages stay in the outbox with an error and can be retried from the admin panel.
 */

export type QueueEmailInput = {
  to: string;
  subject: string;
  text: string;
  kind: "review_verification" | "review_approved" | "saved_search" | "saved_search_test" | "saved_search_match";
};

export function appUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export async function deliverOutboxEmail(id: string): Promise<void> {
  const email = await prisma.emailOutbox.findUnique({ where: { id } });
  if (!email) return;

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    await prisma.emailOutbox.update({
      where: { id: email.id },
      data: { status: "logged", sentAt: new Date(), error: null, attempts: { increment: 1 } },
    });
    console.info(`[email:dev] To: ${email.to} | ${email.subject}`);
    return;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email.to],
        subject: email.subject,
        text: email.text,
      }),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`Resend ${response.status}: ${body.slice(0, 200)}`);
    }
    await prisma.emailOutbox.update({
      where: { id: email.id },
      data: { status: "sent", sentAt: new Date(), error: null, attempts: { increment: 1 } },
    });
  } catch (error) {
    await prisma.emailOutbox.update({
      where: { id: email.id },
      data: {
        status: "failed",
        error: error instanceof Error ? error.message.slice(0, 500) : "Nepoznata greška",
        attempts: { increment: 1 },
      },
    });
  }
}

export async function queueEmail(input: QueueEmailInput): Promise<{ id: string; status: string }> {
  const created = await prisma.emailOutbox.create({
    data: {
      to: input.to.trim().toLowerCase(),
      subject: input.subject,
      text: input.text,
      kind: input.kind,
    },
    select: { id: true },
  });
  await deliverOutboxEmail(created.id);
  const updated = await prisma.emailOutbox.findUnique({
    where: { id: created.id },
    select: { id: true, status: true },
  });
  return updated ?? { id: created.id, status: "pending" };
}

export async function retryOutboxEmail(id: string): Promise<void> {
  const email = await prisma.emailOutbox.findUnique({ where: { id }, select: { id: true } });
  if (!email) return;
  await prisma.emailOutbox.update({
    where: { id: email.id },
    data: { status: "pending", error: null },
  });
  await deliverOutboxEmail(email.id);
}
