import { Prisma } from "@prisma/client";
export type Actor = { id?: string; name: string };
export async function audit(tx: Prisma.TransactionClient, actor: Actor, entity: string, recordId: string, action: string, before?: unknown, after?: unknown, reason?: string) {
  const json = (value: unknown) => value == null ? Prisma.JsonNull : JSON.parse(JSON.stringify(value));
  await tx.auditLog.create({ data: { actorId: actor.id || null, actorName: actor.name, entity, recordId, action, before: json(before), after: json(after), reason: reason || null } });
}
