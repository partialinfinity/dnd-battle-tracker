import type { UserEvent } from '@testing-library/user-event';
import {
  screen,
  findByRole,
  findByText,
  getByRole,
  queryByRole,
  queryByText,
  getAllByRole,
  within,
  waitFor,
} from '@testing-library/react';

export type Row = 'Legendary' | 'Resistance' | 'Slots' | 'Limited' | 'At will';

/** The Spells & Abilities dialog's tabs: Leveled adds a slot spell, Slots sets the slots. */
export type Tab = 'Legendary' | 'Resistance' | 'Leveled' | 'Slots' | 'Limited' | 'At will';

/** The search: Spell, or on the Limited tab Spell or ability. */
const SEARCH = /^Spell( or ability)?$/;
const RESULTS = /^Spell( and ability)? search results$/;
/** A tab's list toggle: "Spells (5)", "Spells & Abilities (2)", "Legendary Actions (1)". */
const LIST = /^(Spells|Spells & Abilities|Legendary Actions) \(\d+\)$/;

export type SpellOptions = {
  srd?: boolean;
  level?: string;
  /** What is typed about it: an empty string clears it. */
  description?: string;
  /** On the Limited row: what it is added as. */
  kind?: 'Spell' | 'Ability';
  limit?: 'Per day' | 'Per rest' | 'Recharge';
  rechargeFrom?: string;
  uses?: number;
  /** Its Uses a Reaction tick box: ticked or not. */
  reaction?: boolean;
};

/**
 * A Creature's spell rows on its card: Slots, Limited and At will. Pills use
 * a spell by its name, dots and diamonds use and restore, each row's + adds
 * one, and a spell's details change or remove it.
 */
export default class SpellRows {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  async findCard(name: string) {
    return screen.findByRole('region', {
      name: new RegExp(`^(active creature )?${name}( expanded)?$`),
    });
  }

  async findRows(name: string) {
    return findByRole(await this.findCard(name), 'group', { name: `${name} spells` });
  }

  async findRow(name: string, row: Row) {
    return findByRole(await this.findRows(name), 'group', { name: row });
  }

  /** The toolbar's Spells & Abilities button, on the Creature's card. */
  async findSpellsButton(name: string) {
    const card = await this.findCard(name);
    const toolbar = getByRole(card, 'toolbar', { name: `${name} toolbar` });
    return getByRole(toolbar, 'button', { name: 'Spells & Abilities' });
  }

  /** Opens the Spells & Abilities dialog from the card's toolbar, on the tab it opens on. */
  async openSpells(name: string) {
    await this.user.click(await this.findSpellsButton(name));
    return screen.findByRole('dialog', { name: `Spells & Abilities for ${name}` });
  }

  findDialog(name: string) {
    return screen.findByRole('dialog', { name: `Spells & Abilities for ${name}` });
  }

  queryDialog(name: string) {
    return screen.queryByRole('dialog', { name: `Spells & Abilities for ${name}` });
  }

  /** Which tab is showing, by its name. */
  assertTab(dialog: HTMLElement, tab: Tab) {
    expect(getByRole(dialog, 'tab', { selected: true })).toHaveAccessibleName(tab);
  }

  /** The dialog's tab, opening the dialog if it isn't. */
  async openAdd(name: string, tab: Tab) {
    const dialog = this.queryDialog(name) ?? (await this.openSpells(name));
    await this.user.click(getByRole(dialog, 'tab', { name: tab }));
    return dialog;
  }

  async closeDialog(name: string) {
    const dialog = await this.findDialog(name);
    await this.user.click(getByRole(dialog, 'button', { name: 'Close' }));
  }

  /** A tab's list of what the Creature has: opened if it is closed. */
  async openList(dialog: HTMLElement) {
    const toggle = getByRole(dialog, 'button', { name: LIST });
    if (toggle.getAttribute('aria-expanded') !== 'true') await this.user.click(toggle);
    return getByRole(dialog, 'list');
  }

  /** The lines of a tab's open list, as they read. */
  async assertList(dialog: HTMLElement, lines: string[]) {
    const list = await this.openList(dialog);
    const found = within(list)
      .getAllByRole('listitem')
      .map((item) => item.querySelector('.spell-list--line')?.textContent);
    expect(found).toEqual(lines);
  }

  async removeFromList(dialog: HTMLElement, spell: string) {
    const list = await this.openList(dialog);
    await this.user.click(getByRole(list, 'button', { name: `Remove ${spell}` }));
  }

  async setOptions(dialog: HTMLElement, options: SpellOptions) {
    const { kind, level, limit, rechargeFrom, uses, description, reaction } = options;
    if (kind) {
      await this.user.selectOptions(getByRole(dialog, 'combobox', { name: 'Add as' }), kind);
    }
    if (level) {
      await this.user.selectOptions(getByRole(dialog, 'combobox', { name: 'Level' }), level);
    }
    if (limit) {
      await this.user.selectOptions(getByRole(dialog, 'combobox', { name: 'Limit' }), limit);
    }
    if (rechargeFrom) {
      await this.user.selectOptions(
        getByRole(dialog, 'combobox', { name: 'Recharges on' }),
        rechargeFrom,
      );
    }
    if (uses !== undefined) {
      const field = getByRole(dialog, 'spinbutton', { name: 'Uses' });
      await this.user.clear(field);
      await this.user.type(field, String(uses));
    }
    if (description !== undefined) {
      const field = getByRole(dialog, 'textbox', { name: 'Custom Description (Optional)' });
      await this.user.clear(field);
      if (description) await this.user.type(field, description);
    }
    if (reaction !== undefined) {
      const box = getByRole(dialog, 'checkbox', { name: 'Uses a Reaction' });
      if ((box as HTMLInputElement).checked !== reaction) await this.user.click(box);
    }
  }

  /** The form's Uses a Reaction tick box, ticked or not: ticked from the SRD once it answers. */
  async assertReactionBox(dialog: HTMLElement, ticked: boolean) {
    await waitFor(() => {
      const box = getByRole(dialog, 'checkbox', { name: 'Uses a Reaction' });
      if (ticked) expect(box).toBeChecked();
      else expect(box).not.toBeChecked();
    });
  }

  /** Adds a spell from a tab of the dialog, as typed (homebrew) or chosen from the SRD search. */
  async addSpell(name: string, tab: Tab, spell: string, options: SpellOptions = {}) {
    const dialog = await this.typeSpell(name, tab, spell, options);
    await this.user.click(getByRole(dialog, 'button', { name: 'Add' }));
    await this.closeDialog(name);
  }

  /** Fills a tab's Add form, leaving the dialog open. */
  async typeSpell(name: string, tab: Tab, spell: string, options: SpellOptions = {}) {
    const dialog = await this.openAdd(name, tab);
    await this.user.type(getByRole(dialog, 'combobox', { name: SEARCH }), spell);
    if (options.srd) {
      const results = await findByRole(dialog, 'listbox', { name: RESULTS });
      await this.user.click(await findByText(results, spell));
    }
    await this.setOptions(dialog, options);
    return dialog;
  }

  async searchSrdSpell(name: string, tab: Tab, spell: string) {
    const dialog = await this.openAdd(name, tab);
    await this.user.type(getByRole(dialog, 'combobox', { name: SEARCH }), spell);
    return dialog;
  }

  async assertLevel(dialog: HTMLElement, level: string) {
    const select = getByRole(dialog, 'combobox', { name: 'Level' }) as HTMLSelectElement;
    expect(select.selectedOptions[0]).toHaveTextContent(level);
  }

  /** Slots per level, on the dialog's Slots tab. */
  async findSlotsStepper(name: string, level: string) {
    const dialog = await this.openAdd(name, 'Slots');
    return findByRole(dialog, 'group', { name: `${level}-level slots` });
  }

  async stepSlots(name: string, level: string, direction: 'More' | 'Fewer', times = 1) {
    const stepper = await this.findSlotsStepper(name, level);
    const button = getByRole(stepper, 'button', { name: `${direction} ${level}-level slots` });
    for (let i = 0; i < times; i += 1) await this.user.click(button);
    await this.user.keyboard('{Escape}');
  }

  /** Sets a level's slots from none, like setSlots('Mage', '1st', 2). */
  setSlots(name: string, level: string, slots: number) {
    return this.stepSlots(name, level, 'More', slots);
  }

  async assertSlotsStepper(
    name: string,
    level: string,
    slots: number,
    bounds: Record<string, boolean>,
  ) {
    const stepper = await this.findSlotsStepper(name, level);
    expect(getByRole(stepper, 'status')).toHaveTextContent(String(slots));
    const button = (direction: string) =>
      getByRole(stepper, 'button', { name: `${direction} ${level}-level slots` });
    expect(button('Fewer')).toHaveProperty('disabled', !bounds.fewer);
    expect(button('More')).toHaveProperty('disabled', !bounds.more);
    await this.user.keyboard('{Escape}');
  }

  /** Presses a button of the rows from the keyboard: focused, then Enter. */
  async pressButton(name: string, button: string | RegExp) {
    const target = getByRole(await this.findRows(name), 'button', { name: button });
    target.focus();
    await this.user.keyboard('{Enter}');
  }

  /** Which control has focus, by its accessible name. */
  assertFocused(control: string) {
    expect(document.activeElement).toHaveAccessibleName(control);
  }

  /** Clicks a spell pill's name: it uses the spell, or for an at will one opens its details. */
  async useSpell(name: string, spell: string) {
    const rows = await this.findRows(name);
    return this.user.click(getByRole(rows, 'button', { name: `Use ${spell}` }));
  }

  async assertExpended(name: string, spell: string, expended = true) {
    const rows = await this.findRows(name);
    const use = getByRole(rows, 'button', { name: `Use ${spell}` });
    if (expended) expect(use).toHaveAttribute('aria-disabled', 'true');
    else expect(use).not.toHaveAttribute('aria-disabled');
  }

  /** Taps a dot or diamond, by its name ("1st-level slot 1 of 4, available"). */
  async tapPip(name: string, pip: string) {
    return this.user.click(getByRole(await this.findRows(name), 'button', { name: pip }));
  }

  /** How many of a group's pips are available and spent, like ('1st-level slot', 3, 1). */
  async assertPips(name: string, what: string, available: number, spent: number) {
    const rows = await this.findRows(name);
    const total = available + spent;
    const names = getAllByRole(rows, 'button')
      .map((pip) => pip.getAttribute('aria-label') ?? '')
      .filter((pip) => pip.startsWith(`${what} `) && pip.includes(` of ${total}, `));
    expect(names.filter((pip) => pip.endsWith('available'))).toHaveLength(available);
    expect(names.filter((pip) => pip.endsWith('spent'))).toHaveLength(spent);
  }

  /** The spells shown in a row, in order. */
  async assertRow(name: string, row: Row, spells: string[]) {
    const found = within(await this.findRow(name, row))
      .queryAllByRole('button', { name: /^(Use .+|.+ details)$/ })
      .filter((button) => !button.classList.contains('spell-pill--info'))
      .map((button) => button.textContent);
    expect(found).toEqual(spells);
  }

  /** The card has no such row: none at all, once it has nothing to show. */
  async assertNoRow(name: string, row: Row) {
    const card = await this.findCard(name);
    const rows = queryByRole(card, 'group', { name: `${name} spells` });
    if (rows) expect(queryByRole(rows, 'group', { name: row })).toBeNull();
  }

  async assertNoSpells(name: string) {
    const card = await this.findCard(name);
    const rows = queryByRole(card, 'group', { name: `${name} spells` });
    if (rows) expect(queryByRole(rows, 'group', { name: /^(Slots|Limited|At will)$/ })).toBeNull();
  }

  /** ⓘ, or an at will or unlevelled spell's own name. */
  async openDetails(name: string, spell: string) {
    const rows = await this.findRows(name);
    await this.user.click(getByRole(rows, 'button', { name: `${spell} details` }));
    return screen.findByRole('dialog', { name: spell });
  }

  /** Rests the mouse on a spell's ⓘ, or its name where that opens its details. */
  async hoverDetails(name: string, spell: string) {
    const rows = await this.findRows(name);
    await this.user.hover(getByRole(rows, 'button', { name: `${spell} details` }));
  }

  async unhoverDetails(name: string, spell: string) {
    const rows = await this.findRows(name);
    await this.user.unhover(getByRole(rows, 'button', { name: `${spell} details` }));
  }

  /** The SRD's part of a spell's details, once it has been looked up. */
  async findSrdText(dialog: HTMLElement) {
    const srd = getByRole(dialog, 'region', { name: 'From the SRD' });
    await waitFor(() => expect(srd).not.toHaveTextContent('Looking up'));
    return srd;
  }

  async closeDetails() {
    await this.user.keyboard('{Escape}');
  }

  async changeSpell(name: string, spell: string, options: SpellOptions) {
    const dialog = await this.openDetails(name, spell);
    await this.user.click(getByRole(dialog, 'button', { name: 'Change' }));
    await this.setOptions(dialog, options);
    await this.user.click(getByRole(dialog, 'button', { name: 'Save' }));
  }

  async removeSpell(name: string, spell: string) {
    const dialog = await this.openDetails(name, spell);
    await this.user.click(getByRole(dialog, 'button', { name: 'Remove' }));
  }

  async assertDetails(name: string, spell: string, text: string) {
    const dialog = await this.openDetails(name, spell);
    expect(dialog).toHaveTextContent(text);
    await this.closeDetails();
  }

  /** The line at the bottom of the card, with Undo. */
  async assertUndoLine(name: string, text: string) {
    const card = await this.findCard(name);
    expect(await findByRole(card, 'status', { name: 'Last spell change' })).toHaveTextContent(text);
  }

  /** A Legendary Action's pill: Take it, or Take back one taken once until its next turn. */
  async findLegendaryAction(name: string, action: string) {
    const row = await this.findRow(name, 'Legendary');
    return getByRole(row, 'button', {
      name: new RegExp(`^(Take|Take back) ${action}, costs \\d$`),
    });
  }

  async takeLegendaryAction(name: string, action: string) {
    await this.user.click(await this.findLegendaryAction(name, action));
  }

  /** The Legendary Actions in the row, by name, as their pills read: "Disrupt Life 1". */
  async assertLegendaryActions(name: string, actions: string[]) {
    const row = await this.findRow(name, 'Legendary');
    const found = within(row)
      .queryAllByRole('button', { name: /^(Take|Take back) .+, costs \d$/ })
      .map((button) => button.getAttribute('aria-label')?.replace(/^(Take back|Take) /, ''));
    expect(found).toEqual(actions);
  }

  async assertTakenThisTurn(name: string, action: string, taken = true) {
    const pill = await this.findLegendaryAction(name, action);
    expect(pill).toHaveAttribute('aria-pressed', String(taken));
  }

  /** The Legendary Action cue on a card, during another Creature's turn. */
  async assertCue(name: string, turnOf: string) {
    const rows = await this.findRows(name);
    const cue = getByRole(rows, 'group', { name: 'Legendary Action cue' });
    expect(cue).toHaveTextContent(`When ${turnOf}’s turn ends: Legendary Action?`);
    expect(cue.parentElement).toHaveClass('spell-legendary__cued');
  }

  async assertNoCue(name: string) {
    const rows = await this.findRows(name);
    expect(queryByRole(rows, 'group', { name: 'Legendary Action cue' })).toBeNull();
  }

  async skipCue(name: string) {
    const rows = await this.findRows(name);
    const cue = getByRole(rows, 'group', { name: 'Legendary Action cue' });
    await this.user.click(getByRole(cue, 'button', { name: 'Skip' }));
  }

  /** Adds a Legendary Action from the dialog's Legendary tab, typed or from the search. */
  async addLegendaryAction(
    name: string,
    action: string,
    { cost, once, srd }: { cost?: number; once?: boolean; srd?: boolean } = {},
  ) {
    const dialog = await this.openAdd(name, 'Legendary');
    await this.user.type(getByRole(dialog, 'combobox', { name: 'Spell or action' }), action);
    if (srd) {
      const results = await findByRole(dialog, 'listbox', { name: /search results$/ });
      await this.user.click(await findByText(results, action));
    }
    if (cost) {
      await this.user.selectOptions(getByRole(dialog, 'combobox', { name: 'Cost' }), String(cost));
    }
    const onceBox = getByRole(dialog, 'checkbox', { name: 'Once until its next turn' });
    if (once !== undefined && (onceBox as HTMLInputElement).checked !== once) {
      await this.user.click(onceBox);
    }
    await this.user.click(getByRole(dialog, 'button', { name: 'Add' }));
    await this.closeDialog(name);
  }

  /** Steps Legendary Resistance on the dialog's Resistance tab, like ('Lich', 'More', 2). */
  async stepLegendaryResistance(name: string, direction: 'More' | 'Fewer', times = 1) {
    const dialog = await this.openAdd(name, 'Resistance');
    const stepper = await findByRole(dialog, 'group', { name: 'Legendary Resistance' });
    const button = getByRole(stepper, 'button', { name: `${direction} Legendary Resistance` });
    for (let i = 0; i < times; i += 1) await this.user.click(button);
    await this.user.keyboard('{Escape}');
  }

  /** A spent Recharge's prompt at the top of the card, as its turn starts. */
  async findRechargePrompt(name: string, ability: string) {
    const card = await this.findCard(name);
    return findByRole(card, 'group', { name: `Recharge ${ability}` });
  }

  async assertNoRechargePrompt(name: string, ability: string) {
    const card = await this.findCard(name);
    expect(queryByRole(card, 'group', { name: `Recharge ${ability}` })).toBeNull();
  }

  async answerRecharge(name: string, ability: string, answer: 'Roll d6' | 'Not now') {
    const prompt = await this.findRechargePrompt(name, ability);
    await this.user.click(getByRole(prompt, 'button', { name: answer }));
  }

  async assertNoUndoLine(name: string) {
    const card = await this.findCard(name);
    expect(queryByRole(card, 'button', { name: /^Undo/ })).toBeNull();
  }

  async undo(name: string) {
    const card = await this.findCard(name);
    const line = await findByRole(card, 'status', { name: 'Last spell change' });
    return this.user.click(getByRole(line, 'button', { name: /^Undo/ }));
  }

  async assertSrdSpell(dialog: HTMLElement, spell: string, shown = true) {
    if (shown) {
      const results = await findByRole(dialog, 'listbox', { name: RESULTS });
      expect(await findByText(results, spell)).toBeVisible();
    } else {
      const results = queryByRole(dialog, 'listbox', { name: RESULTS });
      expect(results && queryByText(results, spell)).toBeFalsy();
    }
  }
}
