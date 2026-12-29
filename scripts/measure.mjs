/*
 * First-load cost per route, measured in Chromium with an empty cache:
 * requests and transferred bytes by type. Usage, against a running server:
 *   node scripts/measure.mjs http://localhost:4310
 */
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:4310';
const routes = [
  ['/', null],
  ['/interpreter', 'Interpreter'],
  ['/interpreter/call', 'Interpreter'],
  ['/interpreter/logs', 'Interpreter'],
  ['/admin/logs', 'Admin'],
  ['/admin/rates', 'Admin'],
];

const browser = await chromium.launch();

async function sessionCookies(role) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base);
  await page.getByRole('radio', { name: role }).check();
  await page.getByLabel('Password').press('Enter');
  await page.waitForURL(/interpreter|admin/);
  const cookies = await context.cookies();
  await context.close();
  return cookies;
}

const kb = (bytes) => (bytes / 1024).toFixed(1);

/** Records every finished request of a page: type and bytes on the wire. */
async function record(page) {
  const client = await page.context().newCDPSession(page);
  await client.send('Network.enable');
  const types = new Map();
  const totals = { requests: 0, bytes: 0, Script: 0, Stylesheet: 0, Font: 0, Document: 0, Other: 0 };
  client.on('Network.responseReceived', (event) => types.set(event.requestId, event.type));
  client.on('Network.loadingFinished', (event) => {
    const type = types.get(event.requestId) ?? 'Other';
    totals.requests++;
    totals.bytes += event.encodedDataLength;
    totals[type in totals ? type : 'Other'] += event.encodedDataLength;
  });
  return totals;
}

const cookies = { Interpreter: await sessionCookies('Interpreter'), Admin: await sessionCookies('Admin') };
const rows = [];

for (const [route, role] of routes) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  if (role) await context.addCookies(cookies[role]);
  const page = await context.newPage();
  const totals = await record(page);
  await page.goto(base + route, { waitUntil: 'networkidle' });
  const timing = await page.evaluate(() => {
    const [nav] = performance.getEntriesByType('navigation');
    const paint = performance.getEntriesByName('first-contentful-paint')[0];
    return { ttfb: Math.round(nav.responseStart), fcp: Math.round(paint?.startTime ?? 0), domNodes: document.querySelectorAll('*').length };
  });
  rows.push({ route, requests: totals.requests, 'total kB': kb(totals.bytes), 'JS kB': kb(totals.Script), 'CSS kB': kb(totals.Stylesheet), 'font kB': kb(totals.Font), 'HTML kB': kb(totals.Document), 'TTFB ms': timing.ttfb, 'FCP ms': timing.fcp, 'DOM nodes': timing.domNodes });

  if (route === '/interpreter') {
    // What going online adds: the call kit chunk(s).
    const before = { ...totals };
    await page.getByRole('button', { name: 'Go online' }).click();
    await page.getByRole('dialog', { name: 'Check your devices' }).waitFor();
    await page.waitForLoadState('networkidle');
    rows.push({ route: '  + go online (call kit)', requests: totals.requests - before.requests, 'total kB': kb(totals.bytes - before.bytes), 'JS kB': kb(totals.Script - before.Script), 'CSS kB': kb(totals.Stylesheet - before.Stylesheet) });
  }
  if (route === '/admin/logs') {
    // The main interaction at its largest input: a filter change over 5,000 rows.
    const before = { ...totals };
    const start = Date.now();
    await page.getByLabel('Language').selectOption('Spanish');
    await page.waitForURL(/language=Spanish/);
    await page.getByText(/^\d+ calls$/).waitFor();
    const elapsed = Date.now() - start;
    await page.getByText('Before cancellation fees').waitFor();
    await page.waitForTimeout(300);
    rows.push({ route: '  + change a filter', requests: totals.requests - before.requests, 'total kB': kb(totals.bytes - before.bytes), 'TTFB ms': elapsed });
  }
  await context.close();
}

console.table(rows);
await browser.close();
