export const OWNER_PLANS = {
  FREE: { name: "Free", limit: 1 },
  PRO: { name: "Pro", limit: 10 },
} as const;
export const OWNER_PRICES = { MONTHLY: 299, YEARLY: 2990 } as const;
export type OwnerCycle = keyof typeof OWNER_PRICES;
export function subscriptionEnd(start: Date, cycle: OwnerCycle) {
  const end = new Date(start);
  const day = start.getUTCDate();
  end.setUTCDate(1);
  if (cycle === "YEARLY") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}
export function effectiveOwnerPlan(subscription: { status: string; startsAt: Date | null; endsAt: Date | null } | null, now = new Date()) {
  return subscription?.status === "ACTIVE" && subscription.startsAt && subscription.startsAt <= now && subscription.endsAt && subscription.endsAt > now ? "PRO" : "FREE";
}
