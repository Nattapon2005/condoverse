import { test, expect } from "@playwright/test";

test("The Room v2: building, extracted floor, plan, images and room modes", async ({ page }, testInfo) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  const failedAssets: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => { if (response.url().includes("/models/the-room-") && !response.ok()) failedAssets.push(`${response.status()} ${response.url()}`); });
  const api = await page.request.get("/api/projects/the-sky-vertex-sukhumvit");
  expect(api.ok()).toBeTruthy();
  const project = await api.json();
  expect(project.buildings).toHaveLength(1);
  expect(project.buildings[0].floors).toHaveLength(26);
  expect(project.roomCount).toBe(241);
  await page.goto("/projects/the-sky-vertex-sukhumvit/3d");
  await expect(page.getByRole("heading", { name: "Building A", exact: true })).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByText("Loading residence…", { exact: true })).toHaveCount(0, { timeout: 60000 });
  await expect(page.getByText("Demonstration model · sample rooms and prices")).toBeVisible();
  await page.screenshot({ path: `test-results/the-room-building-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: /10 Floor 10/ }).click();
  await expect(page.getByRole("heading", { name: "Floor 10", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Building view", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Preparing Floor 10…", { exact: true })).toHaveCount(0);
  await page.screenshot({ path: `test-results/the-room-extracted-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "Floor plan", exact: true }).click();
  await expect(page).toHaveURL(/view=plan/);
  await expect(page.getByText("Loading residence…", { exact: true })).toHaveCount(0, { timeout: 60000 });
  await page.getByRole("button", { name: /Residence DEMO-10-01/ }).click();
  await expect(page).toHaveURL(/view=plan/);
  await expect(page.getByRole("heading", { name: "Unit DEMO-10-01", exact: true })).toBeVisible();
  await page.screenshot({ path: `test-results/the-room-floor-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole("link", { name: "Step inside" }).click();
  await expect(page.getByRole("heading", { name: "Residence DEMO-10-01", exact: true })).toBeVisible();
  const gallery = page.getByRole("region", { name: "Residence gallery" });
  await expect(gallery.locator("img")).toHaveCount(7);
  for (const img of await gallery.locator("img").all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBeTruthy();
  }
  await page.getByRole("link", { name: "Explore your space" }).click();
  for (const mode of ["Floor Plan", "Walk Mode", "360 View", "3D View"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await expect(page.getByRole("button", { name: mode, exact: true })).toHaveAttribute("aria-pressed", "true");
    if (testInfo.project.name === "mobile") {
      const info = (await page.locator(".room-view-info").boundingBox())!;
      const actions = (await page.locator(".room-view-actions").boundingBox())!;
      expect(info.y + info.height).toBeLessThan(actions.y);
    }
    if (mode === "360 View") await expect(page.getByText("A 360° tour has not been added", { exact: false })).toBeVisible();
    else {
      await expect(page.locator("canvas")).toBeVisible();
      await expect(page.getByText(/Preparing room/)).toHaveCount(0, { timeout: 60000 });
      if (mode === "Walk Mode") {
        await expect(page.getByRole("button", { name: "Exit walk mode" })).toBeVisible();
        await page.getByRole("button", { name: "Move forward", exact: true }).dispatchEvent("pointerdown", { pointerId: 1 });
        await page.getByRole("button", { name: "Move forward", exact: true }).dispatchEvent("pointerup", { pointerId: 1 });
      }
    }
    await page.screenshot({ path: `test-results/the-room-${mode.replaceAll(" ", "-")}-${testInfo.project.name}.png` });
  }
  expect(errors).toEqual([]);
  expect(failedAssets).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
  await page.goto("/projects/the-sky-vertex-sukhumvit/3d");
  await page.getByRole("button", { name: /01 Floor 01/ }).click();
  await expect(page.getByText("Common area — no demonstration residences on this floor.")).toBeVisible();
  await page.getByRole("button", { name: "Reset view" }).click();
  await expect(page.getByRole("heading", { name: "Building A", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("The Room: select a floor and a residence by clicking the model", async ({ page }, testInfo) => {
  test.setTimeout(180000);
  await page.goto("/projects/the-sky-vertex-sukhumvit/3d");
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect(page.getByText("Loading residence…", { exact: true })).toHaveCount(0, { timeout: 60000 });
  const footer = page.locator(".viewer-stage-bottom");
  async function findAndClick(pattern: RegExp) {
    await canvas.scrollIntoViewIfNeeded();
    const box = (await canvas.boundingBox())!;
    for (const y of [0.5, 0.55, 0.6, 0.45, 0.65, 0.4, 0.7]) {
      for (const x of [0.5, 0.55, 0.45, 0.6, 0.4, 0.65, 0.35, 0.7]) {
        const point = { x: box.x + box.width * x, y: box.y + box.height * y };
        if (testInfo.project.name === "mobile") {
          await page.touchscreen.tap(point.x, point.y);
          await page.waitForTimeout(150);
          const query = new URL(page.url()).searchParams;
          if (query.has(pattern.source.includes("Floor") ? "floor" : "room")) return;
          continue;
        }
        await page.mouse.move(point.x, point.y);
        // Let React publish the raycast hover label before inspecting it.
        await page.waitForTimeout(80);
        if (pattern.test(await footer.innerText())) {
          await page.mouse.click(point.x, point.y);
          return;
        }
      }
    }
    throw new Error(`No visible mapped surface matched ${pattern}`);
  }
  await findAndClick(/Floor (0[4-9]|1\d|2[0-6])/);
  await expect(page).toHaveURL(/floor=demo-the-room-v2-floor-/);
  await page.getByRole("button", { name: "Floor plan", exact: true }).click();
  await expect(page.getByText("Loading residence…", { exact: true })).toHaveCount(0, { timeout: 60000 });
  await findAndClick(/Unit DEMO-/);
  await expect(page.getByRole("heading", { name: /^Unit DEMO-/ })).toBeVisible();
  await page.screenshot({ path: `test-results/the-room-model-picking-${testInfo.project.name}.png`, fullPage: true });
});
