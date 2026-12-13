import { test, expect } from './external-requests';

test('The application is available offline after the first page load', async ({
  page,
  context,
}) => {
  await page.goto('');
  const title = page.locator('role=heading[name="D&D Battle Tracker"]');
  await expect(title).toBeVisible();
  // The service worker has saved the app for offline use.
  await page.evaluate(() => navigator.serviceWorker.ready);

  await context.setOffline(true);
  await page.reload();
  const offlineTitle = page.locator('role=heading[name="D&D Battle Tracker"]');
  await expect(offlineTitle).toBeVisible();
});

test('New application versions are fetched immediately if the network allows', async ({
  page,
  context,
}) => {
  await page.goto('');
  // Ensure page is controlled by service worker
  await page.reload();

  // New application version
  await context.route('/', async (route) => {
    await route.fulfill({
      body: '<h1>New Title</h1>',
      headers: {
        'content-type': 'text/html',
      },
    });
  });

  await page.reload();
  const newTitle = page.locator('role=heading[name="New Title"]');
  await expect(newTitle).toBeVisible();
});
