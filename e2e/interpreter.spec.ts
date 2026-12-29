import { expect, test } from '@playwright/test';

import { expectAccessible, signIn } from './helpers';

test('flow A: an interpreter takes a call from going online to the call log', async ({ page }) => {
  await signIn(page, 'Interpreter');
  await expect(page.getByRole('heading', { name: 'Hello, Inés' })).toBeVisible();
  await expect(page.getByText('You are offline')).toBeVisible();
  await expectAccessible(page);

  // Going online loads the call kit and opens the device check.
  await page.getByRole('button', { name: 'Go online' }).click();
  const check = page.getByRole('dialog', { name: 'Check your devices' });
  await expect(check).toBeVisible();
  await expectAccessible(page);
  await check.getByRole('button', { name: 'Go online' }).click();
  await expect(page.getByText('You are online', { exact: true })).toBeVisible();

  // The mock engine offers a call after a few seconds.
  const incoming = page.getByRole('dialog', { name: 'Incoming call' });
  await expect(incoming).toBeVisible({ timeout: 15_000 });
  await expect(incoming.getByText('Dr. Hana Castillo')).toBeVisible();
  await expect(incoming.getByText('Spanish ↔ English')).toBeVisible();
  await expectAccessible(page);
  // Escape must not dismiss a call offer; it needs an answer.
  await page.keyboard.press('Escape');
  await expect(incoming).toBeVisible();
  await expect(incoming.getByRole('button', { name: 'Accept' })).toBeFocused();
  await page.keyboard.press('Enter');

  // The room.
  await expect(page).toHaveURL(/\/interpreter\/call$/);
  const room = page.getByRole('region', { name: 'Call with Dr. Hana Castillo' });
  await expect(room.getByRole('heading', { name: 'In this call (3)' })).toBeVisible({ timeout: 15_000 });
  await expectAccessible(page);

  const mic = room.getByRole('button', { name: 'Microphone' });
  await expect(mic).toHaveAttribute('aria-pressed', 'true');
  await mic.click();
  await expect(mic).toHaveAttribute('aria-pressed', 'false');
  await expect(room.getByText('Muted', { exact: true })).toBeAttached();
  const camera = room.getByRole('button', { name: 'Camera' });
  await camera.click();
  await expect(camera).toHaveAttribute('aria-pressed', 'false');

  await room.getByRole('button', { name: 'Drop network (demo)' }).click();
  await expect(room.getByRole('status').filter({ hasText: 'Reconnecting' })).toBeVisible();
  await expect(room.getByRole('status').filter({ hasText: 'Reconnecting' })).toBeHidden({ timeout: 10_000 });

  // The call survives navigation as a docked bar.
  await page.getByRole('link', { name: 'Call logs' }).click();
  await expect(page).toHaveURL(/\/interpreter\/logs$/);
  const mini = page.getByRole('region', { name: 'Current call' });
  await expect(mini).toBeVisible();
  await expect(mini.getByRole('button', { name: 'Microphone' })).toHaveAttribute('aria-pressed', 'false');
  await expectAccessible(page);
  await mini.getByRole('link').click();
  await expect(page).toHaveURL(/\/interpreter\/call$/);
  await expect(mini).toBeHidden();
  await expect(room.getByRole('heading', { name: 'In this call (3)' })).toBeVisible();

  // End, rate, and find the call in the log.
  await room.getByRole('button', { name: 'End call' }).click();
  const rate = page.getByRole('dialog', { name: 'How was the call?' });
  await expect(rate).toBeVisible();
  await rate.getByRole('radio', { name: '4 stars' }).check({ force: true });
  await expectAccessible(page);
  await rate.getByRole('button', { name: 'Save to call log' }).click();

  await expect(page).toHaveURL(/\/interpreter\/logs$/);
  const firstRow = page.getByRole('row').nth(1);
  await expect(firstRow.getByRole('link', { name: /^R-\d+$/ })).toBeVisible();
  await expect(firstRow).toContainText('Cedar Valley Hospital');
  await expect(firstRow).toContainText('Completed');

  // Back online for the next call; the same call is in the admin's log too.
  await page.getByRole('link', { name: 'Home' }).click();
  await expect(page.getByText('You are online', { exact: true })).toBeVisible();
});

test('an interpreter cannot open admin pages, and a signed-out visitor is sent to sign-in', async ({ page }) => {
  await page.goto('/admin/logs');
  await expect(page).toHaveURL(/\/$/);
  await signIn(page, 'Interpreter');
  await page.goto('/admin/rates');
  await expect(page).toHaveURL(/\/interpreter$/);
  const csv = await page.request.get('/admin/logs/export');
  expect(csv.status()).toBe(403);
});

test('an interpreter cannot open someone else\'s call by its address', async ({ page }) => {
  await signIn(page, 'Interpreter');
  await page.getByRole('link', { name: 'Call logs' }).click();
  const own = (await page.getByRole('link', { name: /^C-\d+$/ }).first().textContent()) ?? '';
  await page.goto(`/interpreter/logs?call=${own}`);
  await expect(page.getByRole('dialog', { name: `Call ${own}` })).toBeVisible();

  // C-481904 is in the seeded data and was taken by another interpreter.
  await page.goto('/interpreter/logs?call=C-481904');
  await expect(page.getByRole('table', { name: 'Calls' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the call kit is not downloaded until the interpreter goes online', async ({ page }) => {
  // The device-check dialog's title is text that only the call kit contains.
  const scripts: Promise<string>[] = [];
  page.on('response', (response) => {
    if (response.url().includes('/_next/static/') && response.url().endsWith('.js')) scripts.push(response.text().catch(() => ''));
  });
  const withKit = async () => (await Promise.all(scripts)).filter((source) => source.includes('Check your devices')).length;

  await signIn(page, 'Interpreter');
  await page.waitForLoadState('networkidle');
  expect(scripts.length).toBeGreaterThan(0);
  expect(await withKit()).toBe(0);
  await page.getByRole('button', { name: 'Go online' }).click();
  await expect(page.getByRole('dialog', { name: 'Check your devices' })).toBeVisible();
  expect(await withKit()).toBe(1);
});
