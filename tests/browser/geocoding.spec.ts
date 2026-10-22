import 'dotenv/config';
import { test, expect } from '@playwright/test';

test.use({ trace: 'off' });
test('Project search requires selection, fills coordinates and recovers from failure', async ({ page }) => {
  await page.goto('/login?callbackUrl=/admin/projects');
  await page.getByLabel('Email address').fill(process.env.SEED_ADMIN_EMAIL!);
  await page.getByLabel('Password', { exact: true }).fill(process.env.SEED_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/admin\/projects/);
  await page.getByRole('button', { name: 'Add project', exact: true }).click();
  const latitude = page.getByLabel('Latitude', { exact: false });
  const longitude = page.getByLabel('Longitude', { exact: false });
  await expect(latitude).toHaveValue('');
  let requests = 0;
  await page.route('**/api/admin/geocode', async route => {
    requests++;
    await route.fulfill({ json: { results: [{ label: 'Bangkok, Thailand', latitude: 13.7563, longitude: 100.5018 }] } });
  });
  await page.getByLabel('Find project coordinates').fill('Bangkok');
  expect(requests).toBe(0);
  await page.getByRole('button', { name: 'Find location', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Use location' })).toBeVisible();
  await expect(latitude).toHaveValue('');
  await page.getByRole('button', { name: 'Use location' }).click();
  await expect(latitude).toHaveValue('13.7563');
  await expect(longitude).toHaveValue('100.5018');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.unroute('**/api/admin/geocode');
  await page.route('**/api/admin/geocode', route => route.fulfill({ status: 503, json: { error: 'Location search is unavailable.' } }));
  await page.getByRole('button', { name: 'Find location', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('unavailable');
  await expect(latitude).toHaveValue('13.7563');
  await page.screenshot({ path: `test-results/geocoding-${test.info().project.name}.png` });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
});

test('Anonymous users cannot use the geocoding proxy', async ({ request }) => {
  const response = await request.post('/api/admin/geocode', { data: { query: 'Bangkok' } });
  expect(response.status()).toBe(401);
});
