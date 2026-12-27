import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('visitor submits a correction and the admin API can retrieve it', async ({ page, request }) => {
  const marker = `e2e-${randomUUID()}`;
  const message = `Please verify this catalog entry: ${marker}`;

  await page.goto('/corrections');
  await page.locator('input[type="email"]').fill(`${marker}@example.com`);
  await page.locator('.feedback-form select').selectOption({ label: 'Другое' });
  await page.locator('textarea').fill(message);
  await page.getByRole('button', { name: /Отправить|Submit/i }).click();
  await expect(page.getByRole('status')).toContainText(/отправлено|сохранено|sent|saved/i);

  const login = await request.post('/api/auth/login', {
    data: { email: process.env.TEST_ADMIN_EMAIL, password: process.env.TEST_ADMIN_PASSWORD },
  });
  expect(login.status()).toBe(200);

  const response = await request.get('/api/admin/submissions');
  expect(response.status()).toBe(200);
  const rows = await response.json() as Array<{ id: string; message: string }>;
  const created = rows.find((row) => row.message === message);
  expect(created).toBeTruthy();

  const cleanup = await request.delete(`/api/admin/submissions/${encodeURIComponent(created!.id)}`);
  expect(cleanup.status()).toBe(200);
});
