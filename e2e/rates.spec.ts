import { expect, test } from '@playwright/test';

import { expectAccessible, signIn } from './helpers';

test.beforeEach(async ({ page }) => {
  await signIn(page, 'Admin');
  await page.getByRole('link', { name: 'Rates' }).click();
  await expect(page.getByRole('heading', { name: 'Rates and cancellation' })).toBeVisible();
});

test('flow C: validation after the first submit, then an optimistic save', async ({ page }) => {
  const summary = page.getByRole('complementary', { name: 'Account default' });
  await expect(summary.getByText('Not saved yet')).toBeVisible();
  await expectAccessible(page);

  // A new rule starts empty and takes focus.
  await page.getByRole('button', { name: 'Add a rule' }).click();
  const rule = page.getByRole('group', { name: 'Rule 3' });
  const hours = rule.getByLabel('Hours before start');
  await expect(hours).toBeFocused();
  await expect(rule.getByText('Enter whole hours')).toHaveCount(0);

  // First submit: errors appear and focus moves to the first invalid field.
  await page.getByRole('button', { name: 'Save rates' }).click();
  await expect(page.locator('p[role="alert"]')).toHaveText('Fix 2 fields to save.');
  await expect(hours).toBeFocused();
  await expect(hours).toHaveAttribute('aria-invalid', 'true');
  await expect(hours).toHaveAccessibleDescription(/Enter whole hours from 1 to 720/);
  await expectAccessible(page);

  // From now on errors follow the typing.
  await hours.fill('24');
  await expect(rule.getByText('Rule 1 already covers 24 hours.')).toBeVisible();
  await hours.fill('48');
  await expect(rule.getByText(/already covers/)).toHaveCount(0);

  // Switching the fee type clears the amount.
  const percent = rule.getByLabel('Percent of booked time');
  await percent.fill('25');
  await rule.getByRole('radio', { name: 'Fixed fee' }).check({ force: true });
  await expect(rule.getByLabel('Amount')).toHaveValue('');
  await rule.getByLabel('Amount').fill('40');

  // "Any reason" follows the individual reasons.
  await rule.getByRole('checkbox', { name: 'Duplicate booking' }).uncheck({ force: true });
  await expect(rule.getByRole('checkbox', { name: 'Any reason' })).not.toBeChecked();

  // Hold the server's answer, so what shows meanwhile can only be the optimistic state.
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/admin/rates', async (route) => {
    if (route.request().method() === 'POST') await held;
    await route.continue();
  });
  await page.getByRole('button', { name: 'Save rates' }).click();
  await expect(summary.getByText('Saving')).toBeVisible();
  await expect(summary.getByText(/Less than 48 hours.*a \$40\.00 fee/)).toBeVisible();
  release();
  await expect(page.getByRole('status').filter({ hasText: 'Rates saved.' })).toBeVisible();
  await expect(summary.getByText('Saved', { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('group', { name: 'Rule 3' }).getByLabel('Amount')).toHaveValue('40');
});

test('a failed save rolls the summary back', async ({ page }) => {
  const summary = page.getByRole('complementary', { name: 'Account default' });
  const rate = page.getByRole('group', { name: 'Audio call' }).getByLabel('Rate');
  await rate.fill('9.99');
  await page.getByRole('switch', { name: 'Demo: make the next save fail' }).check({ force: true });
  await page.getByRole('button', { name: 'Save rates' }).click();
  await expect(summary.getByText('$9.99 per minute')).toBeVisible();
  await expect(page.locator('p[role="alert"]')).toContainText('could not save');
  await expect(summary.getByText('$9.99 per minute')).toHaveCount(0);
  await expect(summary.getByText('$1.45 per minute')).toBeVisible();
  // What was typed is still in the form.
  await expect(rate).toHaveValue('9.99');
});

test('each mode enables its own fields', async ({ page }) => {
  const language = page.getByLabel('Language', { exact: true });
  await expect(language).toBeDisabled();
  await page.getByRole('radio', { name: 'One language' }).check({ force: true });
  await expect(language).toBeEnabled();
  await language.selectOption('Korean');

  // A language inherits the default rules until told otherwise.
  const inherit = page.getByRole('switch', { name: 'Use the account default rules' });
  await expect(inherit).toBeChecked();
  await expect(page.getByRole('group', { name: 'Rule 1' })).toHaveCount(0);
  await inherit.uncheck({ force: true });
  await expect(page.getByRole('group', { name: 'Rule 1' })).toBeVisible();

  // Turning the switch off was an edit, so leaving this language asks first.
  await language.selectOption('');
  await page.getByRole('dialog', { name: 'Discard unsaved changes?' }).getByRole('button', { name: 'Discard changes' }).click();
  await expect(language).toHaveValue('');
  await page.getByRole('button', { name: 'Save rates' }).click();
  await expect(language).toHaveAccessibleDescription(/Choose the language/);
});

test('leaving with unsaved changes asks first', async ({ page }) => {
  await page.getByRole('group', { name: 'Video call' }).getByLabel('Rate').fill('2.50');
  await page.getByRole('link', { name: 'Call logs' }).click();
  const dialog = page.getByRole('dialog', { name: 'Discard unsaved changes?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page).toHaveURL(/\/admin\/rates$/);

  await page.getByRole('link', { name: 'Call logs' }).click();
  await dialog.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page).toHaveURL(/\/admin\/logs$/);
});

test('switching scope with unsaved changes asks first', async ({ page }) => {
  const rate = page.getByRole('group', { name: 'Audio call' }).getByLabel('Rate');
  const oneLanguage = page.getByRole('radio', { name: 'One language' });
  const dialog = page.getByRole('dialog', { name: 'Discard unsaved changes?' });
  await rate.fill('9.99');

  await oneLanguage.click({ force: true });
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByRole('radio', { name: 'Account default' })).toBeChecked();
  await expect(rate).toHaveValue('9.99');

  await oneLanguage.click({ force: true });
  await dialog.getByRole('button', { name: 'Discard changes' }).click();
  await expect(oneLanguage).toBeChecked();
  await expect(rate).toHaveValue('1.45');
});

test('a rule with no reason picked takes focus on save', async ({ page }) => {
  const rule = page.getByRole('group', { name: 'Rule 1' });
  const any = rule.getByRole('checkbox', { name: 'Any reason' });
  await any.uncheck({ force: true });
  await page.getByRole('button', { name: 'Save rates' }).click();
  await expect(rule.getByText('Pick at least one reason.')).toBeVisible();
  await expect(any).toBeFocused();
});
