import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { expectAccessible, expectSelectsFit, expectTableFits, signIn } from './helpers';

/* Runs at desktop width and at 375 px (see playwright.config.ts). */

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`sign-in fits the viewport and passes axe (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/');
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
  });

  test(`admin pages fit the viewport and pass axe (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await signIn(page, 'Admin');
    await expect(page.getByText('Before cancellation fees')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectTableFits(page);
    await expectSelectsFit(page);
    await expectAccessible(page);
    await page.goto('/admin/rates');
    await expectNoHorizontalScroll(page);
    await expectSelectsFit(page);
    await expectAccessible(page);
  });
}

test('interpreter pages fit the viewport, in a call too', async ({ page }) => {
  await signIn(page, 'Interpreter');
  await expectNoHorizontalScroll(page);
  await page.getByRole('button', { name: 'Go online' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Go online' }).click();
  await page.getByRole('button', { name: 'Accept' }).click({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'In this call (3)' })).toBeVisible({ timeout: 15_000 });
  await expectNoHorizontalScroll(page);

  // Three people: two tiles side by side, the third centred under them.
  const tiles = page.getByTestId('video-tile');
  await expect(tiles).toHaveCount(3);
  const [first, second, third] = await tiles.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
  expect(first.y).toBe(second.y);
  expect(third.y).toBeGreaterThan(first.y);
  expect(Math.abs(third.x + third.width / 2 - (first.x + second.x + second.width) / 2)).toBeLessThan(1);
  expect(Math.abs(third.width - first.width)).toBeLessThan(1);
  await expectAccessible(page);
});

test('keyboard: the first Tab stop is the skip link, and it moves focus to the content', async ({ page }) => {
  await signIn(page, 'Admin');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

test('reduced motion: the cycling word stays put and the backdrop does not animate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const current = page.locator('[data-state="current"]');
  await expect(current).toHaveText('understood');
  await page.waitForTimeout(3200);
  await expect(current).toHaveText('understood');
  const animations = await page.locator('[data-paused] span').evaluateAll((discs) => discs.map((disc) => getComputedStyle(disc).animationName));
  expect(animations).toEqual(['none', 'none', 'none', 'none']);
});

test('the word cycles when motion is allowed', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-state="current"]')).toHaveText('entendido', { timeout: 6000 });
});

test('the 404 page runs under the Content-Security-Policy', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text());
  });
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  // Client navigation needs the page's scripts to have run.
  await page.getByRole('link', { name: 'Back to Relay' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(blocked).toEqual([]);
});
