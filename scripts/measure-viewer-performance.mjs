import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const label = process.argv[2] || 'baseline';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
await page.addInitScript(() => {
  const stats = { active: false, frames: [], calls: [], triangles: [], draws: 0, tris: 0, last: 0 };
  window.__viewerStats = stats;
  for (const type of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const method of ['drawElements', 'drawArrays']) {
      const original = type.prototype[method];
      type.prototype[method] = function (...args) {
        if (stats.active) { stats.draws++; if (args[0] === 4) stats.tris += args[method === 'drawElements' ? 1 : 2] / 3; }
        return original.apply(this, args);
      };
    }
  }
  function frame(time) {
    if (stats.active) {
      if (stats.last) { stats.frames.push(time - stats.last); stats.calls.push(stats.draws); stats.triangles.push(stats.tris); }
      stats.last = time; stats.draws = 0; stats.tris = 0;
    } else stats.last = 0;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});
const start = Date.now();
await page.goto('http://127.0.0.1:3000/projects/the-sky-vertex-sukhumvit/3d');
await page.locator('canvas').waitFor();
await page.getByText('Loading residence…', { exact: true }).waitFor({ state: 'hidden', timeout: 60000 });
await page.waitForTimeout(2500);
const loadMs = Date.now() - start;
const sample = async name => {
  await page.evaluate(() => { const s = window.__viewerStats; s.frames = []; s.calls = []; s.triangles = []; s.active = true; });
  const box = await page.locator('canvas').boundingBox();
  await page.mouse.move(box.x + box.width * .65, box.y + box.height * .55);
  await page.mouse.down();
  for (let i = 0; i < 40; i++) {
    await page.mouse.move(box.x + box.width * (.65 + .13 * Math.sin(i / 6)), box.y + box.height * (.55 + .05 * Math.cos(i / 6)));
    await page.waitForTimeout(50);
  }
  await page.mouse.up();
  return page.evaluate(name => {
    const s = window.__viewerStats; s.active = false;
    const sorted = [...s.frames].sort((a,b) => a-b);
    const sum = xs => xs.reduce((a,b) => a+b,0);
    return { name, samples: s.frames.length, averageFrameMs: sum(s.frames)/s.frames.length, p95FrameMs: sorted[Math.floor(sorted.length*.95)], averageDrawCalls: sum(s.calls)/s.calls.length, maxDrawCalls: Math.max(...s.calls), averageTriangles: sum(s.triangles)/s.triangles.length };
  }, name);
};
const building = await sample('building-orbit');
const selectedAt = Date.now();
await page.getByRole('button', { name: /10 Floor 10/ }).click();
await page.getByRole('heading', { name: 'Floor 10', exact: true }).waitFor();
const floorSelectionMs = Date.now() - selectedAt;
await page.waitForTimeout(1000);
const extracted = await sample('extracted-floor-orbit');
await page.waitForTimeout(1500);
await page.evaluate(() => { const s = window.__viewerStats; s.calls = []; s.active = true; });
await page.waitForTimeout(1000);
const idleDrawCalls = await page.evaluate(() => { const s = window.__viewerStats; s.active = false; return s.calls.reduce((a,b) => a+b,0); });
const report = { label, measuredAt: new Date().toISOString(), loadMs, floorSelectionMs, idleDrawCallsPerSecond: idleDrawCalls, environment: 'Headless Chrome, desktop 1440x1000, current local server; timings are comparative and not physical-device FPS guarantees', building, extracted };
await mkdir('artifacts/performance', { recursive: true });
await writeFile(`artifacts/performance/${label}.json`, JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
await browser.close();
