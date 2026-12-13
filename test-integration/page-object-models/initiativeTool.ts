import type { UserEvent } from '@testing-library/user-event';
import { screen, findByRole, getByRole } from '@testing-library/react';
import { editChip, findChip } from './acTool';

type Commit = 'Enter' | 'Tab' | 'blur' | 'Escape';

/**
 * A Creature's initiative: in round 0 a field on its card, afterwards its Init
 * chip. Also the initiative strip above the list, and TIE's ↑/↓.
 */
export default class InitiativeTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  findField(name: string) {
    return screen.queryByRole('textbox', { name: `Initiative for ${name}` });
  }

  async setCreatureInitiative(name: string, initiative: string, commit: Commit = 'Enter') {
    const field = this.findField(name);
    if (!field) return editChip(this.user, name, 'Init', initiative, commit as 'Enter');
    await this.user.clear(field);
    await this.user.type(field, initiative);
    if (commit === 'blur') return this.user.click(document.body);
    return this.user.keyboard(`{${commit}}`);
  }

  /** Types into the focused field and commits it, as the DM going down the list does. */
  async typeInitiative(initiative: string, commit: 'Enter' | 'Tab' = 'Enter') {
    await this.user.keyboard(initiative);
    return this.user.keyboard(`{${commit}}`);
  }

  findChip(name: string) {
    return findChip(name, 'Init');
  }

  async rollTheRest() {
    const strip = await screen.findByRole('group', { name: 'Initiative' });
    return this.user.click(getByRole(strip, 'button', { name: 'Roll the rest' }));
  }

  async moveInTie(name: string, direction: 'up' | 'down') {
    const button = await screen.findByRole('button', { name: `Move ${name} ${direction} the tie` });
    return this.user.click(button);
  }

  async assertInitiative(name: string, initiative: string | number) {
    const field = this.findField(name);
    if (field) return expect(field).toHaveValue(String(initiative));
    const chip = await findChip(name, 'Init');
    expect(chip).toHaveAccessibleName(`Init ${initiative}`);
  }

  async assertMissing(name: string) {
    const field = this.findField(name);
    expect(field).toHaveAccessibleDescription('Initiative?');
    expect(field).toHaveValue('');
  }

  async assertFieldFocused(name: string) {
    expect(this.findField(name)).toHaveFocus();
  }

  async assertPlaceholder(name: string, placeholder: string) {
    expect(this.findField(name)).toHaveAttribute('placeholder', placeholder);
  }

  async assertStripCount(set: number, total: number) {
    const strip = await screen.findByRole('group', { name: 'Initiative' });
    expect(strip).toHaveTextContent(`Initiative · ${set} of ${total} set`);
  }

  async assertNoStrip() {
    expect(screen.queryByRole('group', { name: 'Initiative' })).toBeNull();
  }

  async assertRollTheRestDisabled() {
    const strip = await screen.findByRole('group', { name: 'Initiative' });
    const button = getByRole(strip, 'button', { name: 'Roll the rest' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
  }

  /** Whether each of a tied Creature's ↑ and ↓ can be pressed. */
  async assertTie(name: string, { up, down }: { up: boolean; down: boolean }) {
    const card = await screen.findByRole('region', {
      name: new RegExp(`^(active creature )?${name}( expanded)?$`),
    });
    expect(card).toHaveTextContent('TIE');
    const upButton = await findByRole(card, 'button', { name: `Move ${name} up the tie` });
    const downButton = await findByRole(card, 'button', { name: `Move ${name} down the tie` });
    if (up) expect(upButton).toBeEnabled();
    else expect(upButton).toBeDisabled();
    if (down) expect(downButton).toBeEnabled();
    else expect(downButton).toBeDisabled();
  }

  async assertNoTie(name: string) {
    expect(screen.queryByRole('button', { name: `Move ${name} up the tie` })).toBeNull();
  }

  /** The Active Creature's Init chip, or a selected Creature's field, can't change. */
  async assertDisabled(name: string) {
    const field = this.findField(name);
    if (field) return expect(field).toHaveAttribute('readonly');
    const chip = await findChip(name, 'Init');
    expect(chip).toHaveAttribute('aria-disabled', 'true');
  }
}
