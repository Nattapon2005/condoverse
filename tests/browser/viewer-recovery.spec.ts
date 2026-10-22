import { test, expect } from '@playwright/test';
import type { ProjectData } from '../../src/lib/types';

const slugs = ['the-sky-vertex-sukhumvit', 'nimman-garden-residence', 'the-straits', 'aoyama-house', 'seoul-garden'];
for (const slug of slugs) {
  test(`${slug}: loading, failed request, retry and light graphics`, async ({ page }, info) => {
    test.setTimeout(180000);
    const response = await page.request.get(`/api/projects/${slug}`);
    expect(response.ok(), `Project API returned ${response.status()}`).toBeTruthy();
    const project: ProjectData = await response.json();
    const url = project.overview?.url || project.buildings![0].modelAsset!.url;
    let attempts = 0;
    await page.route(`**${url}`, async route => {
      attempts++;
      if (attempts === 1) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        await route.fulfill({ status: 503, body: 'Temporary failure' });
      } else await route.continue();
    });
    await page.goto(`/projects/${slug}/3d`);
    await expect(page.getByRole('progressbar', { name: 'Loading 3D assets' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try 3D again' })).toBeVisible();
    await expect(page.getByAltText('Residence preview')).toBeVisible();
    await expect(page.getByLabel('Building', { exact: true })).toBeEnabled();
    const selection = await page.getByLabel('Building', { exact: true }).inputValue();
    await page.screenshot({ path: info.outputPath('recovery.png'), fullPage: true });
    const start = Date.now();
    await page.getByRole('button', { name: 'Try 3D again' }).click();
    await expect.poll(() => attempts, { timeout: 30000 }).toBeGreaterThanOrEqual(2);
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.locator('.model-loading')).toHaveCount(0, { timeout: 90000 });
    await expect(page.getByRole('button', { name: 'Try 3D again' })).toHaveCount(0);
    const retryToReadyMs = Date.now() - start;
    expect(attempts).toBeGreaterThanOrEqual(2);
    await expect(page.getByLabel('Building', { exact: true })).toHaveValue(selection);
    const canvas = page.locator('canvas');
    const standardWidth = await canvas.evaluate((node: HTMLCanvasElement) => node.width);
    await page.getByRole('button', { name: 'Light graphics' }).click();
    await expect(page.getByRole('button', { name: 'Light graphics' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => canvas.evaluate((node: HTMLCanvasElement) => node.width)).toBeLessThan(standardWidth);
    const lightWidth = await canvas.evaluate((node: HTMLCanvasElement) => node.width);
    await page.screenshot({ path: info.outputPath('light.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
    await info.attach('load-observation', { body: JSON.stringify({ slug, retryToReadyMs, standardWidth, lightWidth, environment: 'Local dev server, warm page and browser cache, simulated viewport; not a device benchmark' }), contentType: 'application/json' });
  });
}

test('interior retry preserves room; direct 360 does not download hidden GLB', async ({ page }) => {
  test.setTimeout(180000);
  const response = await page.request.get('/api/projects/seoul-garden');
  expect(response.ok(), `Project API returned ${response.status()}`).toBeTruthy();
  const project: ProjectData = await response.json();
  const room = project.buildings!.flatMap(b => b.floors).flatMap(f => f.rooms).find(r => r.roomNumber.startsWith('DEMO-') && r.roomType.modelAsset && !r.panoramas?.length)!;
  const modelUrl = room.roomType.modelAsset!.url;
  let attempts = 0;
  await page.route(`**${modelUrl}`, async route => {
    attempts++;
    if (attempts === 1) await route.fulfill({ status: 503, body: 'Temporary failure' });
    else await route.continue();
  });
  await page.goto(`/rooms/${room.id}/3d?mode=360%20View`);
  await expect(page.getByRole('button', { name: '360 View', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(attempts).toBe(0);
  await page.getByRole('button', { name: '3D View', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Try 3D again' })).toBeVisible();
  await page.getByRole('button', { name: 'Try 3D again' }).click();
  await expect.poll(() => attempts, { timeout: 30000 }).toBeGreaterThanOrEqual(2);
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('.model-loading')).toHaveCount(0, { timeout: 60000 });
  await expect(page.getByRole('button', { name: 'Try 3D again' })).toHaveCount(0);
  expect(attempts).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole('heading', { name: `Residence ${room.roomNumber}`, exact: true })).toBeVisible();
});
