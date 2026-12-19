import type { UserEvent } from '@testing-library/user-event';
import { screen, findByRole, findByText, fireEvent, queryByRole } from '@testing-library/react';

function findNoteTool(name: string) {
  return screen.findByRole('combobox', { name: `add note for ${name}` });
}

// Select is the checkbox in the card's header, named Select and the Creature's
// name whether or not it is checked.
const isSelect = (tool: string) => tool === 'Select' || tool === 'Unselect';

export default class CreatureToolbar {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  findToolbar(name: string) {
    return screen.findByRole('toolbar', { name: `${name} toolbar` });
  }

  /** A control of the Creature's toolbar by its accessible name. */
  async findTool(name: string, tool: string) {
    if (isSelect(tool)) return screen.findByRole('checkbox', { name: `Select ${name}` });
    const toolbar = await this.findToolbar(name);
    if (tool === 'Hit points') {
      return findByRole(toolbar, 'textbox', { name: `Damage or heal ${name}: amount or dice` });
    }
    return findByRole(toolbar, 'button', { name: tool });
  }

  /** Of the toolbar's controls, only the one given is in the tab order. */
  async assertOnlyTabable(tools: string[], name: string, tabable: string) {
    for (const tool of tools) {
      const control = await this.findTool(name, tool);
      expect(control).toHaveAttribute('tabindex', tool === tabable ? '0' : '-1');
    }
  }

  /** Opens the HP menu and presses Down or Stabilize. */
  async downOrStabilize(name: string, action: 'Down' | 'Stabilize') {
    const menuButton = await this.findTool(name, 'Hit point options');
    if (menuButton.getAttribute('aria-expanded') !== 'true') await this.user.click(menuButton);
    const toolMenu = await screen.findByRole('menu', { name: `${name} tool menu` });
    return this.user.click(await findByRole(toolMenu, 'button', { name: action }));
  }

  async typeNote(name: string, note: string) {
    const noteTool = await findNoteTool(name);
    return this.user.type(noteTool, note);
  }

  async addNote(name: string, note: string) {
    const noteTool = await findNoteTool(name);
    await this.user.type(noteTool, note);
    const add = await findByRole(noteTool.parentElement!, 'button', { name: 'Add Note' });
    return this.user.click(add);
  }

  async addNoteByKeyboard(name: string, note: string) {
    const noteTool = await findNoteTool(name);
    await this.user.type(noteTool, note);
    return fireEvent.keyDown(noteTool, { key: 'enter', keyCode: 13 });
  }

  async editNote(name: string, noteText: string, newText: string) {
    const noteTool = await findNoteTool(name);
    await this.user.click(noteTool);
    const notes = (await screen.queryByRole('listbox', { name: `${name} notes` })) as HTMLElement;
    const note = await findByText(notes, noteText);
    await this.user.click(note);
    await this.user.type(noteTool, newText);
    const edit = await findByRole(noteTool.parentElement!, 'button', { name: 'Edit Note' });
    return this.user.click(edit);
  }

  async navigateNotesUp(name: string) {
    const noteTool = await findNoteTool(name);
    fireEvent.keyDown(noteTool, { key: 'arrowup', keyCode: 38 });
  }

  async navigateNotesDown(name: string) {
    const noteTool = await findNoteTool(name);
    fireEvent.keyDown(noteTool, { key: 'arrowdown', keyCode: 40 });
  }

  async navigateToNoteByKeyboard(name: string, noteText: string) {
    const noteTool = await findNoteTool(name);
    const notes = screen.queryByRole('listbox', { name: `${name} notes` }) as HTMLElement;
    const noteNodes = notes.childNodes;
    const noteIndex = Array.from(noteNodes).findIndex((node) => node.textContent === noteText);
    const navigationSteps = Array.from({ length: noteIndex });
    const promises = navigationSteps.map(
      () =>
        new Promise((resolve) => {
          const keyDown = fireEvent.keyDown(noteTool, { key: 'arrowdown', keyCode: 40 });
          resolve(keyDown);
        }),
    );
    return Promise.all(promises);
  }

  async editNoteByKeyboard(name: string, noteText: string, newText: string) {
    const noteTool = await findNoteTool(name);
    fireEvent.keyDown(noteTool, { key: 'arrowdown', keyCode: 40 });
    await this.navigateToNoteByKeyboard(name, noteText);
    fireEvent.keyDown(noteTool, { key: 'enter', keyCode: 13 });
    await this.user.type(noteTool, newText);
    return fireEvent.keyDown(noteTool, { key: 'enter', keyCode: 13 });
  }

  async removeNote(name: string, noteText: string) {
    const noteTool = await findNoteTool(name);
    await this.user.click(noteTool);
    const notes = (await screen.queryByRole('listbox', { name: `${name} notes` })) as HTMLElement;
    const note = await findByText(notes, noteText);
    await this.user.click(note);
    const remove = await findByRole(noteTool.parentElement!, 'button', { name: 'Remove note' });
    return this.user.click(remove);
  }

  async removeNoteByKeyboard(name: string, noteText: string) {
    const noteTool = await findNoteTool(name);
    fireEvent.keyDown(noteTool, { key: 'arrowdown', keyCode: 40 });
    await this.navigateToNoteByKeyboard(name, noteText);
    return fireEvent.keyDown(noteTool, { key: 'delete', keyCode: 46 });
  }

  async openNotes(name: string) {
    const notes = screen.queryByRole('listbox', { name: `${name} notes` });
    if (notes) return Promise.resolve();
    const noteTool = await findNoteTool(name);
    return this.user.click(noteTool);
  }

  async closeNotes(name: string) {
    const notes = screen.queryByRole('listbox', { name: `${name} notes` });
    if (notes) {
      const noteTool = await findNoteTool(name);
      return this.user.click(noteTool);
    }
    return Promise.resolve();
  }

  async closeNotesByKeyboard(name: string) {
    const notes = screen.queryByRole('listbox', { name: `${name} notes` });
    if (notes) {
      const noteTool = await findNoteTool(name);
      return fireEvent.keyDown(noteTool, { key: 'esc', keyCode: 27 });
    }
    return Promise.resolve();
  }

  async assertCreatureNoteToolClosed(name: string) {
    const noteTool = await findNoteTool(name);
    return expect(noteTool).toHaveAttribute('aria-expanded', 'false');
  }

  async assertCreatureNoteToolOpen(name: string) {
    const noteTool = await findNoteTool(name);
    return expect(noteTool).toHaveAttribute('aria-expanded', 'true');
  }

  assertCreatureNotesEmpty(name: string) {
    const notes = screen.queryByRole('listbox', { name: `${name} notes` });
    expect(notes).toBe(null);
  }

  async assertCreatureNoteSelected(name: string, noteText: string) {
    const notes = screen.queryByRole('listbox', { name: `${name} notes` }) as HTMLElement;
    const note = await findByText(notes, noteText);
    return expect(note).toHaveAttribute('aria-selected', 'true');
  }

  async assertCreatureNoteNotSelected(name: string, noteText: string) {
    const notes = screen.queryByRole('listbox', { name: `${name} notes` }) as HTMLElement;
    const note = await findByText(notes, noteText);
    return expect(note).toHaveAttribute('aria-selected', 'false');
  }

  async assertCreatureNoteExists(name: string, noteText: string) {
    const notes = screen.queryByRole('listbox', { name: `${name} notes` }) as HTMLElement;
    const note = await findByText(notes, noteText);
    return expect(note).toBeVisible();
  }

  assertCreatureNotesLength(name: string, length: number) {
    const notes = screen.queryByRole('listbox', { name: `${name} notes` }) as HTMLElement;
    expect(notes.childElementCount).toBe(length);
  }

  async selectTool(name: string, tool: string) {
    const toolbarButton = await this.findTool(name, tool);
    return this.user.click(toolbarButton);
  }

  async closeToolbarByKeyboard(name: string) {
    const toolbar = await this.findToolbar(name);
    return fireEvent.keyDown(toolbar, { key: 'esc', keyCode: 27 });
  }

  async navigate(name: string, steps: number, forward: boolean = true) {
    const toolbar = await this.findToolbar(name);
    const navigationSteps = Array.from({ length: steps });
    const key = forward ? 'ArrowRight' : 'ArrowLeft';
    const keyCode = forward ? 39 : 37;
    const promises = navigationSteps.map(
      () =>
        new Promise((resolve) => {
          const keyDown = fireEvent.keyDown(toolbar, { key, code: key, keyCode });
          resolve(keyDown);
        }),
    );
    return Promise.all(promises);
  }

  async navigateHome(name: string) {
    const toolbar = await this.findToolbar(name);
    return fireEvent.keyDown(toolbar, { key: 'home', code: 'home', keyCode: '36' });
  }

  async navigateEnd(name: string) {
    const toolbar = await this.findToolbar(name);
    return fireEvent.keyDown(toolbar, { key: 'end', code: 'end', keyCode: '35' });
  }

  async assertToolbarVisible(name: string) {
    const toolbar = await this.findToolbar(name);
    return expect(toolbar).toBeVisible();
  }

  async assertToolVisible(name: string, tool: string) {
    const toolbarButton = await this.findTool(name, tool);
    return expect(toolbarButton).toBeVisible();
  }

  async assertNoTool(name: string, tool: string) {
    const toolbar = await this.findToolbar(name);
    expect(queryByRole(toolbar, 'button', { name: tool })).toBeNull();
  }

  async assertToolNotFocused(name: string, tool: string) {
    const toolbarButton = await this.findTool(name, tool);
    return expect(toolbarButton).not.toHaveFocus();
  }

  async assertToolFocused(name: string, tool: string) {
    const toolbarButton = await this.findTool(name, tool);
    return expect(toolbarButton).toHaveFocus();
  }

  async assertToolTabable(name: string, tool: string) {
    const toolbarButton = await this.findTool(name, tool);
    return expect(toolbarButton).toHaveAttribute('tabindex', '0');
  }

  async assertToolNotTabable(name: string, tool: string) {
    const toolbarButton = await this.findTool(name, tool);
    return expect(toolbarButton).toHaveAttribute('tabindex', '-1');
  }

  async assertToolMenuVisible(name: string) {
    const toolMenu = await screen.findByRole('menu', { name: `${name} tool menu` });
    return expect(toolMenu).toBeVisible();
  }

  async assertToolMenuNotVisible(name: string) {
    const toolMenu = screen.queryByRole('menu', { name: `${name} tool menu` });
    return expect(toolMenu).toBeNull();
  }

  async asserToolDisabled(name: string, tool: string) {
    const toolbar = await screen.findByRole('toolbar', { name: `${name} toolbar` });
    const toolbarButton = await findByRole(toolbar, 'button', { name: tool });
    expect(toolbarButton).toHaveAttribute('aria-disabled', 'true');
  }
}
