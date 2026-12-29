/*
 * Captures the main screens for the design review: phone and desktop, light
 * and dark. Usage: node e2e/capture.mjs <base-url> <output-dir>
 */
import { mkdir } from 'node:fs/promises';

import { chromium } from '@playwright/test';

const [base = 'http://localhost:4310', out = 'screenshots'] = process.argv.slice(2);
const sizes = { phone: { width: 375, height: 812 }, desktop: { width: 1440, height: 900 } };

async function signIn(page, role) {
  await page.goto(base);
  await page.getByRole('radio', { name: role }).check();
  await page.getByLabel('Password').press('Enter');
  await page.waitForURL(/interpreter|admin/);
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch();

for (const scheme of ['light', 'dark']) {
  for (const [device, viewport] of Object.entries(sizes)) {
    const context = await browser.newContext({ viewport, colorScheme: scheme, deviceScaleFactor: device === 'phone' ? 2 : 1 });
    const page = await context.newPage();
    const shot = (name, options = {}) => page.screenshot({ path: `${out}/${name}-${device}-${scheme}.png`, ...options });

    await page.goto(base);
    await page.waitForTimeout(400);
    await shot('01-signin');

    await signIn(page, 'Interpreter');
    await shot('02-home', { fullPage: true });
    await page.getByRole('button', { name: 'Go online' }).click();
    await page.getByRole('dialog', { name: 'Check your devices' }).waitFor();
    await page.waitForTimeout(300);
    await shot('03-device-check');
    await page.getByRole('dialog').getByRole('button', { name: 'Go online' }).click();
    await page.getByRole('dialog', { name: 'Incoming call' }).waitFor({ timeout: 15000 });
    await page.waitForTimeout(300);
    await shot('04-incoming');
    await page.getByRole('button', { name: 'Accept' }).click();
    await page.getByText('Joined by phone').first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(300);
    await shot('05-room', { fullPage: true });
    await page.getByRole('button', { name: 'Drop network (demo)' }).click();
    await page.waitForTimeout(300);
    await shot('06-reconnecting');
    await page.getByRole('link', { name: 'Call logs' }).click();
    await page.getByRole('region', { name: 'Current call' }).waitFor();
    await page.waitForTimeout(1200);
    await shot('07-mini-call');
    await page.getByRole('button', { name: 'End call' }).click();
    await page.getByRole('dialog', { name: 'How was the call?' }).waitFor();
    await page.getByText('4 stars').click({ force: true });
    await page.waitForTimeout(200);
    await shot('08-rate');
    await page.getByRole('button', { name: 'Save to call log' }).click();
    await page.waitForURL(/interpreter\/logs/);
    await page.waitForTimeout(1200);
    await shot('09-my-logs', { fullPage: true });
    await context.clearCookies({ name: 'relay_session' });

    await signIn(page, 'Admin');
    await page.waitForTimeout(1200);
    await shot('10-admin-logs', { fullPage: true });
    await page.getByRole('link', { name: /^[CR]-\d+$/ }).nth(2).click();
    await page.getByRole('dialog').waitFor();
    await page.waitForTimeout(400);
    await shot('11-drawer');
    await page.goto(`${base}/admin/rates`);
    await page.waitForTimeout(400);
    await shot('12-rates', { fullPage: true });
    await page.getByRole('button', { name: 'Add a rule' }).click();
    await page.getByRole('button', { name: 'Save rates' }).click();
    await page.waitForTimeout(300);
    await shot('13-rates-errors', { fullPage: true });
    await context.close();
  }
}
await browser.close();
