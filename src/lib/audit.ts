import { prisma } from "./prisma";

export type AuditActor = {
  id?: string | null;
  email: string;
};

export const SYSTEM_ACTOR: AuditActor = { id: null, email: "sistem" };

/** Writes an audit log entry. Failures are logged to the server console but never break the main action. */
export async function logAudit(input: {
  actor: AuditActor;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  details?: unknown;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actor.id ?? null,
        actorEmail: input.actor.email,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        details: input.details === undefined ? null : JSON.stringify(input.details),
      },
    });
  } catch (error) {
    console.error("Audit log nije upisan:", error);
  }
}
