import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const base = 'http://127.0.0.1:3000';
const folder = 'artifacts/universe-ui';
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  const projects = await fetch(`${base}/api/projects`).then(r => r.json());
  const routes = ['/', '/explore', '/login', '/register', '/list-your-condo', '/ui-theme-not-found'];
  if (Array.isArray(projects) && projects.length) {
    const project = projects[0];
    routes.push(`/projects/${project.slug}`, `/projects/${project.slug}/3d`);
    const details = await fetch(`${base}/api/projects/${project.slug}`).then(r => r.json());
    const room = details.buildings?.flatMap(b => b.floors.flatMap(f => f.rooms))[0];
    if (room) routes.push(`/rooms/${room.id}`, `/rooms/${room.id}/3d`, `/booking/${room.id}`);
  }
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 960 }, reducedMotion: 'reduce' });
    for (const route of (process.argv[2] ? [process.argv[2]] : routes)) {
      const page = await context.newPage();
      const response = await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      if (route.startsWith('/booking/')) await page.waitForURL('**/login?**', { timeout: 30000 });
      await page.locator('body').waitFor();
      await page.locator('h1').first().waitFor({ state: 'visible', timeout: 45000 });
      await page.screenshot({ path: `${folder}/${width}-${route.replaceAll('/', '_') || 'home'}.png`, fullPage: false, timeout: 30000 });
      const state = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        background: getComputedStyle(document.body).backgroundColor,
        earth: !!document.querySelector('.earth-page'),
        heading: document.querySelector('h1')?.textContent,
        overflowing: [...document.querySelectorAll('body *')].filter(el => el.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(el).position !== 'fixed').slice(0, 12).map(el => ({ tag: el.tagName, class: el.className, width: Math.round(el.getBoundingClientRect().width) })),
      }));
      results.push({ width, route, status: response?.status(), redirected: new URL(page.url()).pathname !== route, ...state });
      await writeFile(`${folder}/results.json`, JSON.stringify(results, null, 2));
      await page.close();
    }
    await context.close();
  }
} finally { await browser.close(); }
await writeFile(`${folder}/results.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
if (results.some(r => r.overflow || (r.status >= 400 && r.route !== '/ui-theme-not-found'))) process.exitCode = 1;
