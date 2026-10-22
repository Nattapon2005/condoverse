import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { effectiveOwnerPlan, OWNER_PLANS } from "./owner-plans";
export async function ownerEntitlement(userId: string, client: Prisma.TransactionClient = db) {
  const now = new Date();
  const subscription = await client.ownerSubscription.findFirst({
    where: { userId, status: "ACTIVE", startsAt: { lte: now }, endsAt: { gt: now } }, orderBy: { endsAt: "desc" },
  });
  const plan = effectiveOwnerPlan(subscription, now);
  const used = await client.condoSubmission.count({ where: { ownerId: userId, status: { in: ["PENDING", "APPROVED"] } } });
  return { plan, limit: OWNER_PLANS[plan].limit, used, endsAt: subscription?.endsAt || null };
}
