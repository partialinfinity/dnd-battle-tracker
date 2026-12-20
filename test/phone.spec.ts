import { devices, type Page } from '@playwright/test';
import { test, expect } from './external-requests';
import { joinBattle } from './fixtures/player';

// The Dungeon Master app on a phone (the "phone" project, a Pixel 7).

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

// On a phone, + Add Creature opens the create form in a bottom sheet.
async function addCreature(page: Page, name: string, initiative: number) {
  await page.getByRole('button', { name: 'Add Creature' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add Creature' });
  await sheet.getByRole('textbox', { name: /Initiative \(optional\)/ }).fill(String(initiative));
  await sheet.getByRole('combobox', { name: /Name/ }).fill(name);
  await sheet.getByRole('button', { name: 'Add creature', exact: true }).click();
  await sheet.getByRole('button', { name: 'Close Add Creature' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('[data-creature-id]', { hasText: name })).toBeVisible();
}

function toolbar(page: Page) {
  return page.getByRole('banner');
}

test('The Dungeon Master runs a battle on a phone', { tag: '@phone' }, async ({ page }) => {
  await page.goto('');
  await addCreature(page, 'Wellby', 20);
  await addCreature(page, 'Goblin', 10);

  // Menu, Round, Turn, Share and a short Next; Creatures and Time Elapsed drop off.
  const bar = toolbar(page);
  await expect(bar.getByRole('button', { name: 'Battle Menu' })).toBeVisible();
  await expect(bar.getByRole('region', { name: 'round' })).toBeVisible();
  await expect(bar.getByRole('region', { name: 'turn' })).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Share: Sharing Off' })).toBeVisible();
  await expect(bar.getByRole('region', { name: 'creatures' })).toBeHidden();
  await expect(bar.getByRole('region', { name: 'time elapsed' })).toBeHidden();

  const start = bar.getByRole('button', { name: 'Start battle' });
  await expect.poll(() => start.innerText()).toBe('Start');
  await start.click();
  const next = bar.getByRole('button', { name: 'Next turn' });
  await expect.poll(() => next.innerText()).toBe('Next');
  await expect(bar.getByRole('region', { name: 'turn' })).toContainText('Wellby');
  await next.click();
  await expect(bar.getByRole('region', { name: 'turn' })).toContainText('Goblin');
  await expect(bar.getByRole('region', { name: 'round' })).toContainText('1');
});

test(
  'Creature toolbar labels sit under their icons on a phone',
  { tag: '@phone' },
  async ({ page }) => {
    await page.goto('');
    await addCreature(page, 'Wellby', 20);
    // The card shows its toolbar once it is clicked.
    await page.getByRole('checkbox', { name: 'Select Wellby' }).focus();
    await page.keyboard.press('Tab');
    const toolbar = page.getByRole('toolbar', { name: 'Wellby toolbar' });
    await expect(toolbar).toBeVisible();
    const conditions = toolbar.getByRole('button', { name: 'Conditions' });
    const icon = await conditions.locator('svg').boundingBox();
    const label = await conditions.locator('.creature-toolbar-button--label').boundingBox();
    expect(icon).not.toBeNull();
    expect(label).not.toBeNull();
    expect(label!.y).toBeGreaterThanOrEqual(icon!.y + icon!.height - 1);
    // The HP field takes a row of its own, above the other tools.
    const hpField = await toolbar.getByRole('group', { name: 'Wellby hit points' }).boundingBox();
    expect(icon!.y).toBeGreaterThanOrEqual(hpField!.y + hpField!.height);
  },
);

test('Sharing opens as a bottom sheet on a phone', { tag: '@phone' }, async ({ page }) => {
  await page.goto('');
  const share = toolbar(page).getByRole('button', { name: 'Share: Sharing Off' });
  const button = await share.boundingBox();
  expect(button!.height).toBeGreaterThanOrEqual(48);
  expect(button!.width).toBeGreaterThanOrEqual(48);
  await expect(share).toContainText('Sharing');
  await expect(share).toContainText('Off');

  await share.click();
  const sheet = page.locator('#share-popover');
  await expect(sheet).toBeVisible();
  const viewport = page.viewportSize()!;
  await expect
    .poll(async () => {
      const box = await sheet.boundingBox();
      return box && { left: box.x, width: box.width, bottom: Math.round(box.y + box.height) };
    })
    .toEqual({ left: 0, width: viewport.width, bottom: viewport.height });
  const start = sheet.getByRole('button', { name: 'Start sharing' });
  expect((await start.boundingBox())!.height).toBeGreaterThanOrEqual(48);

  // The dimmed backdrop closes it.
  await page.mouse.click(viewport.width / 2, 40);
  await expect(sheet).toHaveCount(0);
});

test(
  "A Player's name popover stays on screen on a phone",
  { tag: '@phone' },
  async ({ page, newContext }) => {
    await page.goto('');
    await toolbar(page).getByRole('button', { name: 'Share: Sharing Off' }).click();
    const sheet = page.locator('#share-popover');
    await sheet.getByRole('button', { name: 'Start sharing', exact: true }).click();
    const link = (await sheet.getByRole('link').getAttribute('href'))!;

    const player = await (await newContext(devices['Pixel 7'])).newPage();
    await player.goto(link);
    await joinBattle(player, 'Alice');
    await player.getByRole('button', { name: /^Alice: change your name/ }).click();
    const popover = player.getByRole('dialog', { name: 'Your name' });
    await expect(popover).toBeVisible();
    await popover.evaluate((element) =>
      Promise.all(element.getAnimations({ subtree: true }).map(({ finished }) => finished)),
    );
    const box = (await popover.boundingBox())!;
    const viewport = player.viewportSize()!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  },
);

test(
  'The selection bar folds Down, Lock, Hide and Remove into ⋯ on a phone',
  { tag: '@phone' },
  async ({ page }) => {
    await page.goto('');
    await addCreature(page, 'Goblin', 10);
    await page.getByRole('checkbox', { name: 'Select Goblin' }).check();
    const bar = page.getByRole('toolbar', { name: 'Selected Creatures' });
    await expect(bar).toContainText('1 selected');

    // Conditions is icon-only; the four actions wait behind ⋯.
    await expect(bar.getByRole('button', { name: 'Conditions' })).toHaveText('', {
      useInnerText: true,
    });
    await expect(bar.getByRole('button', { name: 'Down' })).toBeHidden();
    const more = bar.getByRole('button', { name: 'More for the selection' });
    await more.click();
    for (const name of ['Down', 'Lock', 'Hide from Players', /^Remove/]) {
      await expect(bar.getByRole('button', { name })).toBeVisible();
    }
    await bar.getByRole('button', { name: 'Lock' }).click();
    await more.click();
    await expect(bar.getByRole('button', { name: 'Unlock' })).toBeVisible();
  },
);

test('+ Add Creature opens a bottom sheet on a phone', { tag: '@phone' }, async ({ page }) => {
  await page.goto('');
  // Even in round 0, a phone has the button rather than the row.
  await expect(page.getByRole('form', { name: 'Add Creature' })).toHaveCount(0);
  const button = page.getByRole('button', { name: 'Add Creature' });
  await button.click();

  const sheet = page.getByRole('dialog', { name: 'Add Creature' });
  await expect(sheet).toBeVisible();
  const name = sheet.getByRole('combobox', { name: /Name/ });
  await expect(name).toBeFocused();
  // Measure once the sheet has finished rising.
  await sheet.evaluate((element) =>
    Promise.all(element.getAnimations({ subtree: true }).map(({ finished }) => finished)),
  );
  // Name across the top, then Init / HP and AC / Qty in two columns.
  const init = (await sheet.getByRole('textbox', { name: /Initiative/ }).boundingBox())!;
  const hp = (await sheet.getByRole('combobox', { name: /HP/ }).boundingBox())!;
  const nameBox = (await name.boundingBox())!;
  expect(init.y).toBeGreaterThan(nameBox.y + nameBox.height);
  expect(Math.abs(init.y - hp.y)).toBeLessThan(2);
  expect(hp.x).toBeGreaterThan(init.x + init.width);

  await name.fill('Goblin');
  await sheet.getByRole('button', { name: 'Add creature', exact: true }).click();
  await expect(page.locator('[data-creature-id]', { hasText: 'Goblin' })).toBeVisible();
  await expect(name).toHaveValue('');
  await expect(name).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(button).toBeFocused();
});
