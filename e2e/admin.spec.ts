import { expect, test } from '@playwright/test';

import { expectAccessible, expectTableFits, signIn } from './helpers';

test.beforeEach(async ({ page }) => {
  await signIn(page, 'Admin');
});

test('flow B: filters, sort and page live in the URL and render on the server', async ({ page }) => {
  const rows = page.getByRole('table', { name: 'Calls' }).locator('tbody tr');
  await expect(rows).toHaveCount(25);
  await expect(page.getByText('5,000 calls')).toBeVisible();
  // Tiles stream in after the table.
  await expect(page.getByText('Median wait')).toBeVisible();
  await expect(page.getByText('Before cancellation fees')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('checkbox', { name: /Missed/ }).check();
  await expect(page).toHaveURL(/status=missed/);
  await expect(rows.first()).toContainText('Missed');
  await expect(rows.filter({ hasText: 'Completed' })).toHaveCount(0);

  await page.getByLabel('Language').selectOption('Korean');
  await expect(page).toHaveURL(/status=missed&language=Korean/);
  await expect(rows.first()).toContainText('Korean');

  // "Clear filters" also clears a search that was typed and not yet submitted.
  await page.getByLabel('Search').fill('ced');
  await page.getByRole('link', { name: 'Clear filters' }).click();
  await expect(page).toHaveURL(/\/admin\/logs$/);
  await expect(page.getByRole('checkbox', { name: /Missed/ })).not.toBeChecked();
  await expect(page.getByLabel('Search')).toHaveValue('');

  // Search applies on Enter.
  await page.getByLabel('Search').fill('cedar valley');
  await page.getByLabel('Search').press('Enter');
  await expect(page).toHaveURL(/q=cedar\+valley/);
  await expect(rows.first()).toContainText('Cedar Valley Hospital');

  // Sorting is a link; the header reports it.
  await page.getByRole('link', { name: 'Length' }).click();
  await expect(page).toHaveURL(/sort=duration/);
  await expect(page.getByRole('columnheader', { name: 'Length' })).toHaveAttribute('aria-sort', 'descending');

  await page.getByRole('link', { name: 'Next' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText('26–50 of')).toBeVisible();

  // The URL is the state: a reload shows the same view, and a new filter resets the page.
  await page.reload();
  await expect(page.getByLabel('Search')).toHaveValue('cedar valley');
  await expect(page.getByText('26–50 of')).toBeVisible();
  await page.getByLabel('Type').selectOption('video');
  await expect(page).toHaveURL(/modality=video/);
  await expect(page).not.toHaveURL(/page=/);
});

test('the table never cuts a column off: columns leave as it narrows', async ({ page }) => {
  const headers = page.getByRole('columnheader');
  for (const width of [1440, 1280, 1152, 1024, 900, 768, 640, 480, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await expectTableFits(page);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(headers).toHaveText(['Call', 'Started (UTC)', 'Account', 'Language', 'Interpreter', 'Type', 'Wait', 'Length', 'Status', 'Charge']);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(headers).toHaveText(['Call', 'Started (UTC)', 'Account', 'Language', 'Interpreter', 'Length', 'Status', 'Charge']);

  // The widest values: the largest charges and the longest calls.
  await page.getByRole('link', { name: 'Charge' }).click();
  await expect(page).toHaveURL(/sort=charge/);
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectTableFits(page);
  }
});

test('a row opens a drawer that is part of the URL and gives focus back', async ({ page }) => {
  const link = page.getByRole('link', { name: /^C-\d+$/ }).nth(3);
  const id = (await link.textContent()) ?? '';
  await link.click();
  await expect(page).toHaveURL(new RegExp(`call=${id}`));
  const drawer = page.getByRole('dialog', { name: `Call ${id}` });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('Timeline')).toBeVisible();
  await expectAccessible(page);

  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(page).not.toHaveURL(/call=/);
  await expect(link).toBeFocused();

  // Deep link: the drawer is there on first paint.
  await page.goto(`/admin/logs?call=${id}`);
  await expect(page.getByRole('dialog', { name: `Call ${id}` })).toBeVisible();
});

test('a tampered URL falls back field by field', async ({ page }) => {
  await page.goto('/admin/logs?status=exploded&language=Korean&page=-3&sort=price&call=<script>');
  await expect(page.getByLabel('Language')).toHaveValue('Korean');
  await expect(page.getByRole('table', { name: 'Calls' }).locator('tbody tr').first()).toContainText('Korean');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('CSV export follows the filters', async ({ page }) => {
  const response = await page.request.get('/admin/logs/export?language=Polish&status=completed');
  expect(response.headers()['content-type']).toContain('text/csv');
  expect(response.headers()['content-disposition']).toContain('relay-calls.csv');
  const lines = (await response.text()).trim().split('\r\n');
  expect(lines[0]).toBe('Call,Started (UTC),Account,Caller,Interpreter,Language,Type,Status,Wait (s),Length (s),Rating,Charge (USD)');
  expect(lines.length).toBeGreaterThan(100);
  expect(lines.slice(1).every((line) => line.includes(',Polish,') && line.includes(',Completed,'))).toBe(true);

  // An unknown parameter is ignored, whatever it is called.
  const odd = await page.request.get('/admin/logs/export?constructor=x&__proto__=y&language=Polish&status=completed');
  expect(odd.status()).toBe(200);
  expect((await odd.text()).trim().split('\r\n')).toHaveLength(lines.length);
});

test('the sidebar remembers that it is collapsed across a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute('aria-expanded', 'false');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Rates' })).toBeVisible();
});
