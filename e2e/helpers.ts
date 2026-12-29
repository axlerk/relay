import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export async function signIn(page: Page, role: 'Interpreter' | 'Admin') {
  await page.goto('/');
  await page.getByRole('radio', { name: role }).check();
  // Enter in a field submits the form: no click on the button.
  await page.getByLabel('Password').press('Enter');
  await page.waitForURL(role === 'Interpreter' ? '**/interpreter' : '**/admin/logs');
}

/** No WCAG A/AA violations that axe can detect on the current screen. */
export async function expectAccessible(page: Page) {
  // Colours are only meaningful once fades have finished.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

/** The table is no wider than its frame: no column is cut off at the edge. */
export async function expectTableFits(page: Page) {
  const overflow = await page.getByRole('table').evaluate((table) => table.scrollWidth - (table.parentElement?.clientWidth ?? 0));
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Every option of every select fits its control, so no choice shows clipped. */
export async function expectSelectsFit(page: Page) {
  const clipped = await page.evaluate(() => {
    const context = document.createElement('canvas').getContext('2d');
    if (!context) throw new Error('No 2D canvas');
    return [...document.querySelectorAll('select')].flatMap((select) => {
      const style = getComputedStyle(select);
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const room = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return [...select.options].filter((option) => context.measureText(option.text).width > room).map((option) => `${select.name}: ${option.text}`);
    });
  });
  expect(clipped).toEqual([]);
}
