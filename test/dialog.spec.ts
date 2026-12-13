import { test, expect } from './external-requests';

// The confirmation dialog is a native modal <dialog>: the page behind it is
// inert, Escape closes it, and focus returns to the control that opened it.
test.describe('The confirmation dialog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('');
    await page.getByRole('button', { name: 'Battle Menu' }).click();
    await page.getByRole('menuitem', { name: 'Reset battle' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Confirmation' })).toBeVisible();
  });

  test('makes the page behind it inert', async ({ page }) => {
    const nameInput = page.getByRole('combobox', { name: /Name/ });
    const focused = await nameInput.evaluate((input) => {
      input.focus();
      return document.activeElement === input;
    });
    expect(focused).toBe(false);

    const box = await nameInput.boundingBox();
    const hit = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest('dialog, main')?.tagName,
      { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 },
    );
    expect(hit).not.toBe('MAIN');
  });

  test('closes on Escape and returns focus to the control that opened it', async ({ page }) => {
    await page.keyboard.press('Escape');

    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'Reset battle' })).toBeFocused();
  });
});
