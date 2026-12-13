import type { UserEvent } from '@testing-library/user-event';
import { screen, within } from '@testing-library/react';

/** A stat chip on a Creature card's header (AC, Init), edited in place. */
export async function findChip(name: string, label: 'AC' | 'Init') {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const card = await screen.findByRole('region', {
    name: new RegExp(`^(active creature )?${escaped}( expanded)?$`),
  });
  return within(card).findByRole('button', { name: new RegExp(`^${label} `) });
}

export async function editChip(
  user: UserEvent,
  name: string,
  label: 'AC' | 'Init',
  value: string,
  commit: 'Enter' | 'blur' | 'Escape' = 'Enter',
) {
  await user.click(await findChip(name, label));
  const input = await screen.findByRole('textbox', { name: `${label} for ${name}` });
  await user.clear(input);
  await user.type(input, value);
  if (commit === 'blur') return user.click(document.body);
  return user.keyboard(`{${commit}}`);
}

export default class AcTool {
  user: UserEvent;
  constructor(user: UserEvent) {
    this.user = user;
  }

  setCreatureAc(name: string, ac: string, commit: 'Enter' | 'blur' | 'Escape' = 'Enter') {
    return editChip(this.user, name, 'AC', ac, commit);
  }

  async assertAc(name: string, ac: string | number) {
    const chip = await findChip(name, 'AC');
    expect(chip).toHaveAccessibleName(`AC ${ac}`);
  }
}
