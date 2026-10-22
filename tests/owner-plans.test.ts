import { test } from "node:test";
import assert from "node:assert/strict";
import { effectiveOwnerPlan, subscriptionEnd } from "../src/lib/owner-plans";
test("monthly renewal clamps month end and preserves time", () => {
  assert.equal(subscriptionEnd(new Date("2027-01-31T12:34:56Z"), "MONTHLY").toISOString(), "2027-02-28T12:34:56.000Z");
  assert.equal(subscriptionEnd(new Date("2028-01-31T12:34:56Z"), "MONTHLY").toISOString(), "2028-02-29T12:34:56.000Z");
});
test("yearly renewal clamps leap day", () => {
  assert.equal(subscriptionEnd(new Date("2028-02-29T09:00:00Z"), "YEARLY").toISOString(), "2029-02-28T09:00:00.000Z");
});
test("pending, future, revoked and expired subscriptions do not grant Pro", () => {
  const now = new Date("2026-10-18T12:00:00Z");
  const active = { status: "ACTIVE", startsAt: new Date("2026-10-01T12:00:00Z"), endsAt: new Date("2026-11-01T12:00:00Z") };
  assert.equal(effectiveOwnerPlan(active, now), "PRO");
  assert.equal(effectiveOwnerPlan(null, now), "FREE");
  for (const status of ["PENDING", "REVOKED", "REJECTED", "SUPERSEDED"]) assert.equal(effectiveOwnerPlan({ ...active, status }, now), "FREE");
  assert.equal(effectiveOwnerPlan({ ...active, endsAt: now }, now), "FREE");
  assert.equal(effectiveOwnerPlan({ ...active, startsAt: new Date("2026-10-19T00:00:00Z") }, now), "FREE");
});
