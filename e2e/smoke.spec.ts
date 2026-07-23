import { test, expect } from '@playwright/test';

test('create room shows a 4-char code (REST + SignalR + render)', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('name-input').fill('SmokeHost');
  await page.getByTestId('create-room').click();
  const code = page.getByTestId('room-code');
  await expect(code).toBeVisible({ timeout: 15_000 });
  const text = (await code.textContent() ?? '').trim();
  expect(text).toMatch(/^[A-Z2-9]{4}$/);
});
