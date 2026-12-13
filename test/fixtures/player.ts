import { expect, type Page } from '@playwright/test';

/**
 * A Player who opens a share link joins the battle first. Only a link that
 * leads to a battle asks, and only once for each Player identity.
 */
export async function joinBattle(page: Page, displayName = '') {
  const dialog = page.getByRole('dialog', { name: 'Join the battle' });
  // The status pill renders with the dialog, if there is one.
  await page.locator('.session-pill').waitFor();
  if (!(await dialog.isVisible())) return;
  if (displayName) {
    await dialog.getByRole('textbox').fill(displayName);
    await dialog.getByRole('button', { name: 'Join', exact: true }).click();
  } else {
    await dialog.getByRole('button', { name: 'Join without a name' }).click();
  }
  await expect(dialog).toBeHidden();
}
