// Exercise a candidate model through the existing viewer without publishing it.
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, devices, expect } from '@playwright/test';

const folder = path.resolve(process.argv[2] || 'artifacts/condo-models/2026-10-03-v3/the-room-sukhumvit-38');
const output = path.join(folder, 'website-preview');
await mkdir(output, { recursive: true });
const prefix = '/models/the-room-sukhumvit-38/2026-10-02-v2/';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const [name, options] of [['desktop', { viewport: { width: 1440, height: 1000 } }], ['mobile', devices['iPhone 13']]]) {
    const page = await browser.newPage({ ...options, reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      window.__candidateDraws = 0;
      for (const type of [WebGLRenderingContext, WebGL2RenderingContext]) {
        const original = type.prototype.drawElements;
        type.prototype.drawElements = function (...args) {
          window.__candidateDraws++;
          return original.apply(this, args);
        };
      }
    });
    const errors = [], loaded = new Set();
    page.on('pageerror', error => errors.push(error.message));
    await page.route(`**${prefix}**`, async route => {
      const relative = decodeURIComponent(new URL(route.request().url()).pathname.slice(prefix.length));
      const file = path.resolve(folder, relative);
      assert.ok(file.startsWith(folder + path.sep), 'Candidate file stays inside the delivery');
      loaded.add(relative);
      await route.fulfill({ path: file, contentType: file.endsWith('.glb') ? 'model/gltf-binary' : 'image/png' });
    });
    await page.goto('http://127.0.0.1:3000/projects/the-sky-vertex-sukhumvit/3d');
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByText('Loading residence…', { exact: true })).toHaveCount(0, { timeout: 60000 });
    // Canvas visibility alone can precede both Suspense and the first model frame.
    await page.waitForFunction(() => window.__candidateDraws > 100, null, { timeout: 60000 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(output, `${name}-building.png`), fullPage: true });
    // Floor 15 contains a terrace, so this also checks the reduced tree meshes.
    await page.getByRole('button', { name: /15 Floor 15/ }).click();
    await expect(page.getByRole('heading', { name: 'Floor 15', exact: true })).toBeVisible();
    await expect(page.getByText('Preparing Floor 15…', { exact: true })).toHaveCount(0);
    await page.screenshot({ path: path.join(output, `${name}-extracted.png`), fullPage: true });
    await page.getByRole('button', { name: 'Floor plan', exact: true }).click();
    await expect(page.getByText('Loading residence…', { exact: true })).toHaveCount(0, { timeout: 60000 });
    await page.getByRole('button', { name: /Residence DEMO-15-01/ }).click();
    await expect(page.getByRole('heading', { name: 'Unit DEMO-15-01', exact: true })).toBeVisible();
    await page.screenshot({ path: path.join(output, `${name}-floor.png`), fullPage: true });
    await page.getByRole('link', { name: 'Step inside', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Residence gallery' }).locator('img')).toHaveCount(7);
    await page.getByRole('link', { name: 'Explore your space', exact: true }).click();
    for (const mode of ['Floor Plan', 'Walk Mode', '3D View']) {
      await page.getByRole('button', { name: mode, exact: true }).click();
      await expect(page.getByRole('button', { name: mode, exact: true })).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('canvas')).toBeVisible();
      await expect(page.getByText(/Preparing room/)).toHaveCount(0, { timeout: 60000 });
    }
    assert.ok(loaded.has('models/building_a.glb'));
    assert.ok(loaded.has('models/floors/a_floor_15.glb'));
    assert.ok(loaded.has('models/room-types/room_type_a.glb'));
    assert.deepEqual(errors, []);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    results.push({ viewport: name, passed: true, candidateFilesLoaded: [...loaded], pageErrors: errors });
    await page.close();
  }
  const report = { checkedAt: new Date().toISOString(), passed: true, websiteIntegrated: false, scope: 'Candidate GLBs substituted only in isolated Playwright requests; existing v2 database and public files untouched. List selection, extracted terrace floor, room details and mode entry; physical mobile/FPS and exhaustive mesh picking excluded.', results };
  await writeFile(path.join(output, 'validation.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
