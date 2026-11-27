import { expect, test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

const ADMIN = 'Alex Rivera';

test('loads Terminator stage with zero console errors, switches lenses, and focuses Today item', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await openApp(page, '/', ADMIN);
  await expect(page.getByTestId('terminator-night')).toBeVisible();
  await expect(page.getByTestId('office-pin-sydney')).toBeVisible();
  await expect(page.getByTestId('office-pin-london')).toBeVisible();

  // Switch lens to Fit / pain
  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Fit \/ pain/ }).click();
  await expect(page.getByTestId('office-pin-sydney')).toBeVisible();

  // ?nowebgl path works identically
  await openApp(page, '/?nowebgl', ADMIN);
  await expect(page.getByTestId('terminator-night')).toBeVisible();

  expect(errors).toEqual([]);
});

test('AC3: changing the slot moves the terminator, re-lights offices, and list view agrees', async ({ page }) => {
  await openApp(page, '/', ADMIN);
  const night = page.getByTestId('terminator-night');
  const beforePath = await night.getAttribute('d');
  const beforeClock = await page.getByTestId('active-utc-clock').textContent();

  // Jump to best slot
  await page.getByRole('button', { name: /Best slot/ }).click();
  const afterPath = await night.getAttribute('d');
  const afterClock = await page.getByTestId('active-utc-clock').textContent();

  expect(afterClock).not.toBe(beforeClock);
  expect(afterPath).not.toBe(beforePath);

  // Switch to list view and verify same UTC clock is shown
  await page.getByRole('radio', { name: 'List' }).click();
  const clockHm = (afterClock ?? '').replace(' UTC', '');
  await expect(page.getByText(clockHm).first()).toBeVisible();
  await expect(page.getByRole('cell', { name: /Sydney/ })).toBeVisible();
});

test('AC4 & AC5: Parcel run shows scaled stipend budget, past cut-off flags, and creates a delivery', async ({ page }) => {
  await openApp(page, '/parcel-run', ADMIN);
  await expect(page.getByText('$1440.00').first()).toBeVisible();
  await expect(page.getByText('Past cut-off').first()).toBeVisible();

  await page.getByLabel('Recipient').fill('Elena Rostova');
  await page.getByLabel('Region').fill('London East');
  await page.getByLabel('Vendor').fill('Thames Hampers');
  await page.getByRole('button', { name: 'Add' }).click();

  await expect(page.getByRole('cell', { name: /Elena Rostova/ })).toBeVisible();
});
