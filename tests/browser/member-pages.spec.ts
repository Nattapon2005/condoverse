import "dotenv/config";
import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { randomUUID } from "node:crypto";

test("member pages share the public theme, retain profile editing and isolate collections", async ({ page }, testInfo) => {
  const db = new PrismaClient();
  const suffix = randomUUID();
  const password = `Member-${suffix}`;
  const ids: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const passwordHash = await hash(password, 10);
    const user = await db.user.create({ data: { name: "Member Preview", email: `member-ui-${suffix}@example.invalid`, passwordHash } });
    ids.push(user.id);
    const other = await db.user.create({ data: { name: "Other member", email: `other-ui-${suffix}@example.invalid`, passwordHash } });
    ids.push(other.id);
    const project = await db.project.findFirstOrThrow({ where: { published: true, status: "ACTIVE" } });
    await db.favorite.create({ data: { userId: other.id, projectId: project.id } });
    await page.goto("/profile");
    await expect(page).toHaveURL(/login/);
    await page.getByLabel("Email address").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.reload();
    const accountTrigger = page.locator(".site-header .account-menu-trigger");
    await accountTrigger.click();
    const accountDialog = page.locator("dialog[open].account-settings-dialog");
    const accountPanel = accountDialog.locator(".account-settings-panel");
    const entrySamples = await accountPanel.evaluate(async element => {
      const samples = [];
      for (let index = 0; index < 50; index++) {
        await new Promise(requestAnimationFrame);
        const rect = element.getBoundingClientRect();
        samples.push({ x: Math.round(rect.x), transform: getComputedStyle(element).transform, scrollLeft: element.parentElement!.scrollLeft, dialogScroll: element.closest("dialog")!.scrollLeft });
      }
      return samples;
    });
    expect(entrySamples[0].x - entrySamples.at(-1)!.x).toBeGreaterThan(80);
    expect(entrySamples.every(sample => sample.scrollLeft === 0 && sample.dialogScroll === 0)).toBe(true);
    // Entry must visibly pass through an intermediate position, not jump to zero.
    const entryProgress = () => accountPanel.evaluate(element => new DOMMatrix(getComputedStyle(element).transform).m41 / element.getBoundingClientRect().width);
    await expect.poll(entryProgress).toBeLessThan(0.8);
    await expect.poll(() => accountPanel.evaluate(element => new DOMMatrix(getComputedStyle(element).transform).m41)).toBe(0);
    await page.getByRole("button", { name: "ปิดการตั้งค่า", exact: true }).click();
    await expect(accountDialog).toBeVisible();
    await expect.poll(() => accountPanel.evaluate(element => new DOMMatrix(getComputedStyle(element).transform).m41)).toBeGreaterThan(20);
    await expect(accountPanel).toHaveCSS("opacity", "1");
    await expect(accountDialog).toHaveCount(0);
    await expect(accountTrigger).toBeFocused();
    await accountTrigger.click();
    await expect.poll(entryProgress).toBeGreaterThan(0.1);
    await expect.poll(entryProgress).toBeLessThan(0.8);
    await expect.poll(() => accountPanel.evaluate(element => new DOMMatrix(getComputedStyle(element).transform).m41)).toBe(0);
    await accountDialog.getByRole("link", { name: "รายการโปรด" }).click();
    await expect(accountDialog).toBeVisible();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page).toHaveURL(/\/favorites$/);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/profile");
    await expect(page.locator(".member-navigation a[aria-current=page]")).toHaveAttribute("href", "/profile");
    await expect(page.locator(".resident-workspace")).toHaveCount(0);
    await page.getByLabel("ชื่อที่แสดง", { exact: true }).fill("Member Updated");
    await page.getByLabel("เบอร์โทรศัพท์", { exact: true }).fill("0812345678");
    await page.getByRole("button", { name: "บันทึกการเปลี่ยนแปลง" }).click();
    await expect(page.getByRole("status")).toContainText("บันทึกโปรไฟล์เรียบร้อยแล้ว");
    await page.reload();
    await expect(page.getByLabel("ชื่อที่แสดง", { exact: true })).toHaveValue("Member Updated");
    await expect(page.getByLabel("เบอร์โทรศัพท์", { exact: true })).toHaveValue("0812345678");
    await expect(page.getByLabel("ชื่อที่แสดง", { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("profile.png"), fullPage: true });
    for (const [legacy, destination] of [["/dashboard", "/my-space"], ["/dashboard/profile", "/profile"], ["/dashboard/bookings?confirmed=test", "/bookings?confirmed=test"], ["/dashboard/recent", "/recent"], ["/dashboard/favorites", "/favorites"]]) {
      await page.goto(legacy);
      await expect(page).toHaveURL(`http://localhost:3000${destination}`);
      await expect(page.locator(".member-navigation")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    await expect(page.locator(".saved-empty")).toBeVisible();
    await db.favorite.create({ data: { userId: user.id, projectId: project.id } });
    await page.reload();
    await expect(page.locator(".saved-residence-card")).toHaveCount(1);
    await expect(page.locator(".collection-hero")).toBeVisible();
    if (testInfo.project.name === "mobile") {
      await page.getByRole("button", { name: "รายการโปรด", exact: true }).click();
      await expect(page.getByRole("navigation", { name: "พื้นที่ส่วนตัว" })).toBeVisible();
      await page.getByRole("button", { name: "รายการโปรด", exact: true }).click();
    } else {
      const main = await page.locator(".member-main").boundingBox();
      const sidebar = await page.locator(".member-sidebar").boundingBox();
      expect(sidebar!.x + sidebar!.width).toBeLessThan(main!.x);
      await page.getByRole("button", { name: "ย่อเมนูด้านข้าง" }).click();
      await expect(page.locator(".member-sidebar")).toHaveClass(/is-collapsed/);
      await expect(page.locator(".member-sidebar nav a[aria-current=page] > span")).toBeHidden();
      await expect(page.getByRole("navigation", { name: "พื้นที่ส่วนตัว" }).getByRole("link", { name: "รายการโปรด", exact: true })).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("sidebar-collapsed.png"), fullPage: true });
      await page.getByRole("button", { name: "ขยายเมนูด้านข้าง" }).click();
      await expect(page.locator(".member-sidebar nav a[aria-current=page] > span")).toBeVisible();
    }
    await expect(page.locator(".site-header")).toHaveCSS("position", "sticky");
    await expect(page.locator(".member-sidebar")).toHaveCSS("position", "fixed");
    const sidebarTop = (await page.locator(".member-sidebar").boundingBox())!.y;
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect.poll(async () => (await page.locator(".site-header").boundingBox())?.y).toBe(0);
    await expect.poll(async () => (await page.locator(".member-sidebar").boundingBox())?.y).toBe(sidebarTop);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: testInfo.outputPath("favorites-tech.png"), fullPage: true });
    await page.getByRole("navigation", { name: "ประเภทที่พัก" }).getByRole("link", { name: "ห้องพัก" }).click();
    await expect(page.locator(".saved-empty")).toBeVisible();
    await page.getByRole("navigation", { name: "ประเภทที่พัก" }).getByRole("link", { name: "โครงการ" }).click();
    await expect(page.locator(".saved-residence-card")).toHaveCount(1);
    await page.getByRole("button", { name: "Remove from favorites" }).click();
    await expect(page.locator(".saved-empty")).toBeVisible();
    expect(await db.favorite.count({ where: { userId: other.id } })).toBe(1);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/my-space");
    await expect(page.locator(".member-discovery")).toBeVisible();
    await page.mouse.move(800, 300);
    await page.mouse.wheel(0, 350);
    await page.screenshot({ path: testInfo.outputPath("my-space.png"), fullPage: true });
    await expect(page.locator(".member-scroll-progress")).toBeAttached();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator(".member-scroll-progress")).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  }
});
