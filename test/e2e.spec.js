const { test, expect } = require('./external-requests');

test('An error message is displayed if the shared resources cannot be downloaded', async ({ page, context }) => {
  await page.goto('');
  const title = page.locator('role=heading[name="D&D Battle Tracker"]');
  await expect(title).toBeVisible();

  await context.setOffline(true);
  await page.locator('role=button[name="Battle Menu"]').click();
  await page.locator('role=menuitem[name="Share battle"]').click();
  const offlineMessage = page.locator('text=Error sharing battle with players. Try toggling share button.');
  await expect(offlineMessage).toBeVisible();
});

test('The application is available offline after the first page load', async ({ page, context }) => {
  await page.goto('');
  const title = page.locator('role=heading[name="D&D Battle Tracker"]');
  await expect(title).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  const offlineTitle = page.locator('role=heading[name="D&D Battle Tracker"]');
  await expect(offlineTitle).toBeVisible();
});

test('New application versions are fetched immediately if the network allows', async ({ page, context }) => {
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

test('An error message is displayed if the DM Tips view cannot be downloaded', async ({ page, context }) => {
  await page.goto('');
  const title = page.locator('role=heading[name="D&D Battle Tracker"]');
  await expect(title).toBeVisible();

  await context.setOffline(true);
  await page.locator('role=button[name="DM Tips"]').click();
  const offlineMessage = page.locator('text=This page is not available right now. Please check your internet connection.');
  await expect(offlineMessage).toBeVisible();
});

test('The view can be changed when the application is offline', async ({ page, context }) => {
  await page.goto('');
  const title = page.locator('role=heading[name="D&D Battle Tracker"]');
  await expect(title).toBeVisible();

  await context.setOffline(true);
  await page.locator('role=button[name="DM Tips"]').click();
  await page.locator('role=button[name="Initiative"]').click();
  const creatureNameInput = page.locator('text=Creature Name');
  await expect(creatureNameInput).toBeVisible();
});
