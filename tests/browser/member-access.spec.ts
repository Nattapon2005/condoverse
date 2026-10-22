import "dotenv/config";
import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { randomUUID } from "node:crypto";
import { accountDestination, safeAccountPath } from "../../src/lib/account-navigation";

test("account destinations keep private admin paths and unsafe redirects out of member logins", () => {
  expect(accountDestination("ADMIN")).toBe("/admin");
  expect(accountDestination("USER")).toBe("/my-space");
  expect(accountDestination("USER", "/admin/projects?edit=one")).toBe("/my-space");
  expect(accountDestination("ADMIN", "/admin/submissions")).toBe("/admin/submissions");
  expect(accountDestination("USER", "/list-your-condo")).toBe("/list-your-condo");
  for (const value of ["https://untrusted.invalid", "//untrusted.invalid", "/\\untrusted.invalid", "/login", "/account?next=/account", "/\n/evil"]) expect(safeAccountPath(value)).toBeNull();
});

test("public registration creates a member even if an admin role is supplied", async ({ request }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "Registration role enforcement runs once.");
  const db = new PrismaClient();
  const email = `signup-${randomUUID()}@example.invalid`;
  try {
    const response = await request.post("/api/register", { data: { name: "Registration fixture", email, password: `Fixture-${randomUUID()}`, role: "ADMIN" } });
    expect(response.status(), await response.text()).toBe(201);
    expect((await db.user.findUniqueOrThrow({ where: { email } })).role).toBe("USER");
  } finally { await db.user.deleteMany({ where: { email } }); await db.$disconnect(); }
});

test("account menus, role destinations and owner submissions respect account boundaries", async ({ page }, testInfo) => {
  const db = new PrismaClient();
  const suffix = randomUUID();
  const password = `Fixture-${suffix}`;
  const ids: string[] = [];
  const browserErrors: string[] = [];
  page.on("pageerror", error => browserErrors.push(error.message));
  try {
    const passwordHash = await hash(password, 10);
    const member = await db.user.create({ data: { name: "Member access fixture", email: `member-${suffix}@example.invalid`, passwordHash } });
    ids.push(member.id);
    const admin = await db.user.create({ data: { name: "Admin access fixture", email: `admin-${suffix}@example.invalid`, passwordHash, role: "ADMIN" } });
    ids.push(admin.id);
    await db.condoSubmission.create({ data: { ownerId: admin.id, projectName: `Private request ${suffix}`, description: "Other account private data", addressLine: "1 Test Street", subdistrict: "Test", district: "Test", province: "Test", postalCode: "12345", country: "Testland", latitude: 10, longitude: 100, startingPrice: 1000000, contactName: "Private contact", contactPhone: "0800000000" } });

    await page.goto("/explore");
    await expect(page.locator(".account-signin")).toBeVisible();
    await page.goto("/list-your-condo");
    await expect(page.locator(".condo-login")).toBeVisible();
    await expect(page.locator(".condo-form")).toHaveCount(0);
    expect((await page.request.post("/api/submissions", { data: {} })).status()).toBe(401);

    async function login(email: string, target: string, query = "") {
      await page.goto(`/login${query}`);
      await page.getByLabel("Email address").fill(email);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    }
    await login(member.email, "/my-space");
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/my-space$/);
    expect((await page.request.get("/api/admin/users")).status()).toBe(403);
    expect((await page.request.patch("/api/admin/submissions/nonexistent", { data: { decision: "APPROVED" } })).status()).toBe(403);
    await page.goto("/account?next=/admin/projects");
    await expect(page).toHaveURL(/\/my-space$/);
    await page.goto("/explore");
    const trigger = page.locator(".site-header .account-menu-trigger");
    await trigger.click();
    const dialog = page.locator("dialog[open]");
    await expect(dialog.locator(".account-settings-overlay")).toHaveCSS("opacity", "1");
    await expect(dialog.locator('a[href^="/admin"]')).toHaveCount(0);
    await expect(dialog.locator('a[href="/profile"]')).toBeVisible();
    await expect(dialog.locator('a[href="/list-your-condo"]')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("member-profile-menu.png") });
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.locator('dialog[open] a[href="/dashboard/submissions"]').click();
    await expect(page).toHaveURL(/\/dashboard\/submissions$/);
    await expect(page.locator(".member-submission-empty")).toBeVisible();
    await expect(page.locator(".member-submissions")).not.toContainText(`Private request ${suffix}`);
    const empty = await page.request.get("/api/submissions");
    expect(await empty.json()).toEqual([]);

    const payload = { projectName: `Member condo ${suffix}`, description: "Submitted for admin review", addressLine: "10 Test Avenue", subdistrict: "Test", district: "Test", province: "Test", postalCode: "12345", country: "Testland", latitude: 10, longitude: 100, startingPrice: 2000000, contactName: "Member owner", contactPhone: "0800000000", ownerId: admin.id, status: "APPROVED", published: true };
    const sent = await page.request.post("/api/submissions", { data: payload });
    expect(sent.status(), await sent.text()).toBe(201);
    const { id } = await sent.json();
    const request = await db.condoSubmission.findUniqueOrThrow({ where: { id } });
    expect(request.ownerId).toBe(member.id);
    expect(request.status).toBe("PENDING");
    await page.reload();
    await expect(page.locator(".member-submission-card")).toContainText(payload.projectName);
    await expect(page.locator(".status-pending")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("member-owner-requests.png"), fullPage: true });
    await page.goto("/list-your-condo");
    await expect(page.locator(".condo-form")).toBeVisible();

    await login(admin.email, "/admin");
    await page.goto("/admin/submissions");
    const review = page.locator(".submission-card").filter({ hasText: payload.projectName });
    await expect(review).toBeVisible();
    const reviewed = await page.request.patch(`/api/admin/submissions/${id}`, { data: { decision: "REJECTED", reviewNote: "Please confirm ownership details." } });
    expect(reviewed.status(), await reviewed.text()).toBe(200);
    await page.goto("/explore");
    await page.locator(".site-header .account-menu-trigger").click();
    await expect(page.locator('dialog[open] a[href="/admin"]')).toBeVisible();
    await page.keyboard.press("Escape");

    await login(member.email, "/dashboard/submissions", "?callbackUrl=/dashboard/submissions");
    await expect(page.locator(".status-rejected")).toBeVisible();
    await expect(page.locator(".member-review-note")).toContainText("Please confirm ownership details.");
    expect(browserErrors).toEqual([]);
  } finally {
    await db.auditLog.deleteMany({ where: { actorId: { in: ids } } });
    await db.condoSubmission.deleteMany({ where: { ownerId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  }
});
