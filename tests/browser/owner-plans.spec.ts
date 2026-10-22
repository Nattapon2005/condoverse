import "dotenv/config";
import { test, expect, type BrowserContext } from "@playwright/test";
import { PrismaClient, type User } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";

test("owner package review, authorization, renewal and concurrent quota enforcement", async ({ browser, request }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Business transitions run once; responsive UI is checked separately.");
  const db = new PrismaClient();
  const suffix = randomUUID();
  const password = `Owner-${suffix}`;
  const ids: string[] = [];
  const contexts: BrowserContext[] = [];
  const users: User[] = [];
  try {
    for (const role of ["USER", "USER", "ADMIN"] as const) {
      const user = await db.user.create({ data: { name: `Owner plan fixture ${users.length}`, email: `owner-plan-${users.length}-${suffix}@example.invalid`, passwordHash: await hash(password, 10), role } });
      users.push(user); ids.push(user.id);
    }
    async function login(index: number) {
      const context = await browser.newContext(); contexts.push(context);
      const page = await context.newPage();
      await page.goto("http://localhost:3000/login?callbackUrl=/owner-plans");
      await page.getByLabel("Email address").fill(users[index].email);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page).toHaveURL(/\/owner-plans$/);
      return { page, api: context.request };
    }
    expect((await request.post("/api/owner-subscriptions", { data: { cycle: "MONTHLY" } })).status()).toBe(401);
    const owner = await login(0), other = await login(1), admin = await login(2);
    expect((await owner.api.patch("/api/admin/owner-subscriptions", { data: {} })).status()).toBe(403);
    const requestPlan = await owner.api.post("/api/owner-subscriptions", { data: { cycle: "MONTHLY", amount: 1, status: "ACTIVE" } });
    expect(requestPlan.status()).toBe(201);
    const planId = (await requestPlan.json()).id;
    expect((await db.ownerSubscription.findUniqueOrThrow({ where: { id: planId } })).amount).toBe(299);
    expect((await owner.api.post("/api/owner-subscriptions", { data: { cycle: "YEARLY" } })).status()).toBe(409);
    expect((await other.api.patch("/api/owner-subscriptions", { data: { id: planId } })).status()).toBe(409);
    expect((await owner.api.patch("/api/owner-subscriptions", { data: { id: planId } })).status()).toBe(200);
    const next = await owner.api.post("/api/owner-subscriptions", { data: { cycle: "YEARLY" } });
    const nextId = (await next.json()).id;
    const review = () => admin.api.patch("/api/admin/owner-subscriptions", { data: { id: nextId, decision: "APPROVE", note: "Fixture verification" } });
    const reviews = await Promise.all([review(), review()]);
    expect(reviews.map(r => r.status()).sort()).toEqual([200, 409]);
    const active = await db.ownerSubscription.findUniqueOrThrow({ where: { id: nextId } });
    expect(active.amount).toBe(2990); expect(active.status).toBe("ACTIVE");
    await owner.page.reload();
    await expect(owner.page.locator(".owner-plan-current")).toContainText("Pro");
    await expect(owner.page.locator(".owner-plan-current")).toContainText("0 / 10");
    await expect(owner.page.locator("main.owner-plans")).toBeVisible();
    await expect(owner.page.getByRole("heading", { name: "พื้นที่สำหรับประกาศของคุณ" })).toBeVisible();
    await owner.page.screenshot({ path: "artifacts/owner-plans-desktop.png", fullPage: true });
    await owner.page.setViewportSize({ width: 390, height: 844 });
    await owner.page.screenshot({ path: "artifacts/owner-plans-mobile.png", fullPage: true });
    expect(await owner.page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    const base = { description: "Fixture", addressLine: "Demo 1", subdistrict: "Marina", district: "Marina", province: "Singapore", postalCode: "018956", country: "Singapore", latitude: 1.283, longitude: 103.86, startingPrice: 5000000, contactName: "Fixture", contactPhone: "0800000000" };
    for (let i = 0; i < 9; i++) await db.condoSubmission.create({ data: { ...base, projectName: `Quota ${suffix}-${i}`, ownerId: users[0].id } });
    const submissions = await Promise.all([0, 1].map(i => owner.api.post("/api/submissions", { data: { ...base, addressLine: `Unique ${i}`, projectName: `Concurrent ${suffix}-${i}` } })));
    expect(submissions.map(r => r.status()).sort()).toEqual([201, 403]);
    expect(await db.condoSubmission.count({ where: { ownerId: users[0].id } })).toBe(10);
    const renewal = await owner.api.post("/api/owner-subscriptions", { data: { cycle: "MONTHLY" } });
    const renewalId = (await renewal.json()).id;
    expect((await admin.api.patch("/api/admin/owner-subscriptions", { data: { id: renewalId, decision: "APPROVE", note: "Fixture renewal" } })).status()).toBe(200);
    const renewed = await db.ownerSubscription.findUniqueOrThrow({ where: { id: renewalId } });
    expect(renewed.endsAt!.getTime()).toBeGreaterThan(active.endsAt!.getTime());
    expect((await db.ownerSubscription.findUniqueOrThrow({ where: { id: nextId } })).status).toBe("SUPERSEDED");
    expect((await admin.api.patch("/api/admin/owner-subscriptions", { data: { id: renewalId, decision: "REVOKE", note: "Fixture revoke" } })).status()).toBe(200);
    expect((await owner.api.post("/api/submissions", { data: { ...base, projectName: `Free denied ${suffix}` } })).status()).toBe(403);
    const pendingOther = await other.api.post("/api/owner-subscriptions", { data: { cycle: "MONTHLY" } });
    const otherId = (await pendingOther.json()).id;
    expect((await admin.api.patch("/api/admin/owner-subscriptions", { data: { id: otherId, decision: "REJECT", note: "Fixture rejection" } })).status()).toBe(200);
    expect((await db.ownerSubscription.findUniqueOrThrow({ where: { id: otherId } })).status).toBe("REJECTED");
    await admin.page.goto("http://localhost:3000/admin/owner-subscriptions");
    await expect(admin.page.getByRole("heading", { name: "แพ็กเกจเจ้าของคอนโด" })).toBeVisible();
    expect(await db.auditLog.count({ where: { actorId: { in: ids }, entity: "owner-subscriptions" } })).toBeGreaterThan(5);
  } finally {
    for (const context of contexts) await context.close();
    if (ids.length) {
      await db.auditLog.deleteMany({ where: { actorId: { in: ids } } });
      await db.condoSubmission.deleteMany({ where: { ownerId: { in: ids } } });
      await db.ownerSubscription.deleteMany({ where: { userId: { in: ids } } });
      await db.user.deleteMany({ where: { id: { in: ids } } });
    }
    await db.$disconnect();
  }
});
