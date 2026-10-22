import { test, expect } from "@playwright/test";

test("public pages share Aoyama navigation styles across client navigation", async ({ page }, testInfo) => {
  async function appearance() {
    await page.mouse.move(0, 500);
    await expect(page.locator("#condoverse-navigation")).toBeVisible();
    return page.locator("#condoverse-navigation").evaluate(header => {
      const style = getComputedStyle(header);
      const brand = getComputedStyle(header.querySelector(".brand")!);
      const nav = getComputedStyle(header.querySelector("nav")!);
      return { height: style.height, position: style.position, background: style.background, padding: style.padding, brandColor: brand.color, font: brand.fontSize, spacing: brand.letterSpacing, gap: nav.gap, links: Array.from(header.querySelectorAll("nav > a")).map(link => ({ href: link.getAttribute("href"), color: getComputedStyle(link).color })) };
    });
  }
  await page.goto("/projects/aoyama-house");
  const reference = await appearance();
  expect(reference.position).toBe("sticky");
  await page.locator("#condoverse-navigation").getByRole("link", { name: "Residences", exact: true }).click();
  await expect(page).toHaveURL(/\/explore$/);
  expect(await appearance()).toEqual(reference);
  await page.locator("#condoverse-navigation").getByRole("link", { name: "ลงคอนโด", exact: true }).click();
  await expect(page).toHaveURL(/\/list-your-condo$/);
  expect(await appearance()).toEqual(reference);
  for (const route of ["/login", "/register"]) {
    await page.goto(route);
    expect(await appearance()).toEqual(reference);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.goto("/");
  const earth = await appearance();
  expect(earth.brandColor).toBe("rgb(241, 238, 230)");
  expect(earth.links.map(link => link.href)).toEqual(reference.links.map(link => link.href));
  expect(earth.height).toBe(reference.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("shared-navbar-earth.png") });
  await page.locator("#condoverse-navigation").getByRole("link", { name: "Residences", exact: true }).click();
  await expect(page).toHaveURL(/\/explore$/);
  expect(await appearance()).toEqual(reference);
});
