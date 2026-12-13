import { pipName, spellPipGroups } from './spellPips';

describe('spellPipGroups', () => {
  it('groups spell slots by level, in level order, skipping levels without slots', () => {
    const groups = spellPipGroups({
      totalSpellSlots: { '3rd': 2, '1st': 4, '2nd': 0 },
      usedSpellSlots: { '1st': 1 },
      spells: {},
    });
    expect(groups).toEqual([
      { kind: 'slot', key: '1st', label: '1st', total: 4, used: 1 },
      { kind: 'slot', key: '3rd', label: '3rd', total: 2, used: 0 },
    ]);
  });

  it('adds per-day spells after the slots', () => {
    const groups = spellPipGroups({
      totalSpellSlots: { '1st': 2 },
      usedSpellSlots: null,
      spells: {
        fireball: { label: 'Fireball', total: 1, used: 1 },
        shield: { label: 'Shield' },
      },
    });
    expect(groups).toEqual([
      { kind: 'slot', key: '1st', label: '1st', total: 2, used: 0 },
      { kind: 'spell', key: 'fireball', label: 'Fireball', total: 1, used: 1 },
    ]);
  });

  it('shows a saved battle with uses but no total as that many, all spent', () => {
    const groups = spellPipGroups({
      totalSpellSlots: null,
      usedSpellSlots: { '2nd': 2 },
      spells: { light: { label: 'Light', used: 3 } },
    });
    expect(groups).toEqual([
      { kind: 'slot', key: '2nd', label: '2nd', total: 2, used: 2 },
      { kind: 'spell', key: 'light', label: 'Light', total: 3, used: 3 },
    ]);
  });

  it('never shows more used than the total', () => {
    const [group] = spellPipGroups({
      totalSpellSlots: { '1st': 2 },
      usedSpellSlots: { '1st': 5 },
    });
    expect(group.used).toBe(2);
  });

  it('has nothing for a Creature without spellcasting', () => {
    expect(spellPipGroups({})).toEqual([]);
  });
});

describe('pipName', () => {
  it('names a slot by its level, place and state', () => {
    const group = { kind: 'slot', key: '1st', label: '1st', total: 4, used: 1 } as const;
    expect(pipName(group, 0)).toBe('1st-level slot 1 of 4, available');
    expect(pipName(group, 3)).toBe('1st-level slot 4 of 4, spent');
  });

  it('names a per-day spell use', () => {
    const group = { kind: 'spell', key: 'fireball', label: 'Fireball', total: 2, used: 0 } as const;
    expect(pipName(group, 1)).toBe('Fireball use 2 of 2, available');
  });
});
