import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlayerApp from '../app/PlayerApp';
import type { PlayerViewStatus } from '../../display/playerSession';
import type { LimitedUse } from '../../domain/types';
import type {
  ControlledCreature,
  ControllerIntent,
  ControllerView,
  SharedBattle,
} from '../../sharing/protocol';

const wolf: ControlledCreature = {
  id: 1,
  name: 'Wolf',
  initiative: 15,
  alive: true,
  conditions: [],
  notes: [],
  shownToPlayers: true,
  hitPointsShownToPlayers: false,
  healthPoints: 9,
  maxHealthPoints: 11,
  temporaryHealthPoints: null,
  armorClass: 13,
};

const shared = (round = 1): SharedBattle => ({
  battleId: 'B',
  round,
  creatures: [{ ...wolf, shownToPlayers: true, healthPoints: undefined }],
  activeCreatureId: null,
});

function renderController({
  status = 'live',
  creature = wolf,
  round = 1,
}: { status?: PlayerViewStatus; creature?: ControlledCreature; round?: number } = {}) {
  const onIntent = vi.fn<(intent: ControllerIntent) => boolean>(() => true);
  const view: ControllerView = { creatures: [creature] };
  const app = (now: PlayerViewStatus) => (
    <PlayerApp
      battleId="B"
      onRetry={null}
      view={view}
      onIntent={onIntent}
      status={now}
      battle={shared(round)}
    />
  );
  const { rerender, unmount } = render(app(status));
  return {
    onIntent,
    setStatus: (now: PlayerViewStatus) => rerender(app(now)),
    unmountAll: unmount,
  };
}

const card = () => screen.getByRole('region', { name: /^Wolf/ });
const ribbon = () => card().querySelector('.control-ribbon') as HTMLElement;

async function openMenu(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(within(card()).getByRole('button', { name: label }));
}

/** The toolbar's Spells & Abilities dialog, on one of its tabs. */
async function openTab(user: ReturnType<typeof userEvent.setup>, tab: string) {
  await openMenu(user, 'Spells & Abilities');
  const dialog = screen.getByRole('dialog', { name: 'Spells & Abilities for Wolf' });
  await user.click(within(dialog).getByRole('tab', { name: tab }));
  return dialog;
}

describe("A Controller's stats", () => {
  it('sends the AC typed into the AC chip, and says it is on its way', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await user.click(within(card()).getByRole('button', { name: 'AC 13' }));
    // The chip's input opens focused, its value selected.
    await user.keyboard('15{Enter}');
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({ op: 'setAc', creatureId: 1, ac: 15 });
    expect(ribbon()).toHaveTextContent('Sending AC…');
  });

  it('marks their Reaction used from its chip, and restores it', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ creature: { ...wolf, reactionUsed: true } });
    await user.click(within(card()).getByRole('button', { name: 'Wolf: Reaction used' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'setReactionUsed',
      creatureId: 1,
      used: false,
    });
    expect(ribbon()).toHaveTextContent('Sending Reaction…');
  });

  it('greys out the Reaction chip while the Dungeon Master is away', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ status: 'waiting' });
    const chip = within(card()).getByRole('button', { name: 'Wolf: Reaction available' });
    expect(chip).toHaveAttribute('aria-disabled', 'true');
    await user.click(chip);
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('shows no Reaction on a card the Player does not Control', () => {
    render(
      <PlayerApp
        battleId="B"
        onRetry={null}
        view={{ creatures: [] }}
        onIntent={() => true}
        status="live"
        battle={shared()}
      />,
    );
    expect(within(card()).queryByRole('button', { name: /Reaction|react/ })).toBeNull();
  });

  it('sends the initiative typed into the Init chip', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await user.click(within(card()).getByRole('button', { name: 'Init 15' }));
    await user.keyboard('18{Enter}');
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'setInitiative',
      creatureId: 1,
      initiative: 18,
    });
    expect(ribbon()).toHaveTextContent('Sending Init…');
  });

  it('sends max HP and temp HP from the HP menu, each named on the ribbon', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await openMenu(user, 'Hit point options');
    await user.type(within(card()).getByRole('spinbutton', { name: 'add/edit max hp Wolf' }), '20');
    await user.click(within(card()).getByRole('button', { name: 'Add/Edit Max HP' }));
    await user.type(within(card()).getByRole('spinbutton', { name: 'add/edit temp hp Wolf' }), '5');
    await user.click(within(card()).getByRole('button', { name: 'Add/Edit Temp HP' }));
    expect(onIntent.mock.calls).toEqual([
      [{ op: 'setMaxHp', creatureId: 1, maxHp: 20 }],
      [{ op: 'setTempHp', creatureId: 1, tempHp: 5 }],
    ]);
    expect(ribbon()).toHaveTextContent('Sending Max HP, Temp HP…');
  });

  it('stabilizes a downed Creature from the HP menu', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ creature: { ...wolf, alive: false } });
    await openMenu(user, 'Hit point options');
    await user.click(within(card()).getByRole('button', { name: 'Stabilize' }));
    expect(onIntent).toHaveBeenLastCalledWith({ op: 'stabilize', creatureId: 1 });
    expect(ribbon()).toHaveTextContent('Sending Stabilize…');
  });

  it('offers only what a Controller may change: no Shown to Players, no Alias, no Lock', async () => {
    const user = userEvent.setup();
    renderController();
    await openMenu(user, 'Hit point options');
    expect(within(card()).getByRole('button', { name: 'Down' })).toBeInTheDocument();
    expect(within(card()).queryByRole('button', { name: /HP shown|HP hidden/i })).toBeNull();
    await openMenu(user, 'More');
    expect(within(card()).queryByRole('textbox', { name: /alias/i })).toBeNull();
    expect(within(card()).queryByRole('button', { name: /Lock|Remove|Hide|Show/ })).toBeNull();
  });

  it('renames a Creature with no Alias from More', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await openMenu(user, 'More');
    const field = within(card()).getByRole('textbox', { name: 'Name for Wolf' });
    await user.clear(field);
    await user.type(field, 'Grey Wolf{Enter}');
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'setName',
      creatureId: 1,
      name: 'Grey Wolf',
    });
    expect(ribbon()).toHaveTextContent('Sending Name…');
  });

  it('says the Dungeon Master named a Creature with an Alias, and offers no rename', async () => {
    const user = userEvent.setup();
    renderController({ creature: { ...wolf, aliased: true } });
    await openMenu(user, 'More');
    expect(within(card()).queryByRole('textbox', { name: 'Name for Wolf' })).toBeNull();
    expect(card()).toHaveTextContent("The Dungeon Master named it: you can't rename it.");
  });

  it('greys out the chips, and sends nothing from them, while the Dungeon Master is away', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ status: 'waiting' });
    const ac = within(card()).getByRole('button', { name: 'AC 13' });
    expect(ac).toHaveAttribute('aria-disabled', 'true');
    await user.click(ac);
    expect(within(card()).queryByRole('textbox', { name: 'AC for Wolf' })).toBeNull();
    expect(within(card()).getByRole('button', { name: 'Hit point options' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('closes an open menu when the Dungeon Master goes away', async () => {
    const user = userEvent.setup();
    const { setStatus } = renderController();
    await openMenu(user, 'More');
    expect(within(card()).getByRole('textbox', { name: 'Name for Wolf' })).toBeInTheDocument();
    setStatus('waiting');
    expect(within(card()).queryByRole('textbox', { name: 'Name for Wolf' })).toBeNull();
  });
});

describe("A Controller's conditions", () => {
  const poisoned = {
    text: 'Poisoned',
    appliedAtRound: 1,
    appliedAtSeconds: 0,
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Poisoned',
    id: 'poisoned-1',
  };

  it('adds a condition from Conditions, and says it is on its way', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await openMenu(user, 'Conditions');
    await user.click(within(card()).getByRole('checkbox', { name: 'Poisoned' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'addCondition',
      creatureId: 1,
      condition: 'Poisoned',
    });
    expect(ribbon()).toHaveTextContent('Sending Conditions…');
  });

  it('removes one from Conditions, or from its chip on the card', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ creature: { ...wolf, conditions: [poisoned] } });
    await user.click(within(card()).getByRole('button', { name: 'Remove Poisoned from Wolf' }));
    await openMenu(user, 'Conditions');
    await user.click(within(card()).getByRole('checkbox', { name: 'Poisoned' }));
    const removing = { op: 'removeCondition', creatureId: 1, condition: 'Poisoned' };
    expect(onIntent.mock.calls).toEqual([[removing], [removing]]);
  });

  it('greys out the chips and Conditions, and sends nothing from them, while the Dungeon Master is away', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({
      status: 'waiting',
      creature: { ...wolf, conditions: [poisoned] },
    });
    const chip = within(card()).getByRole('button', { name: 'Remove Poisoned from Wolf' });
    expect(chip).toHaveAttribute('aria-disabled', 'true');
    await user.click(chip);
    const conditions = within(card()).getByRole('button', { name: 'Conditions' });
    expect(conditions).toHaveAttribute('aria-disabled', 'true');
    await user.click(conditions);
    expect(within(card()).queryByRole('checkbox', { name: 'Poisoned' })).toBeNull();
    expect(onIntent).not.toHaveBeenCalled();
  });
});

describe("A Controller's spellcasting and notes", () => {
  const caster: ControlledCreature = { ...wolf, totalSpellSlots: { '2nd': 3 }, usedSpellSlots: {} };

  it('spends a slot from its pip on the card, and says it is on its way', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ creature: caster });
    await user.click(
      within(card()).getByRole('button', { name: '2nd-level slot 1 of 3, available' }),
    );
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'setUsedSpellSlots',
      creatureId: 1,
      level: '2nd',
      slots: 1,
    });
    expect(ribbon()).toHaveTextContent('Sending Spell slots…');
  });

  it('sets a level’s slots from the Slots tab', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    const panel = await openTab(user, 'Slots');
    await user.click(within(panel).getByRole('button', { name: 'More 1st-level slots' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'setTotalSpellSlots',
      creatureId: 1,
      level: '1st',
      slots: 1,
    });
  });

  const shield: LimitedUse = {
    id: 4,
    name: 'Shield',
    usedAs: 'limitedUse',
    limit: { type: 'perDay' },
    total: 2,
    used: 0,
    spells: [{ id: 3, name: 'Shield', level: 1 }],
  };

  it('uses a spell by its name, and its Undo sends the old count back', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ creature: { ...wolf, spellsAndAbilities: [shield] } });
    await user.click(within(card()).getByRole('button', { name: 'Use Shield' }));
    const using = { op: 'setLimitedUseUsed', creatureId: 1, limitedUseId: 4 };
    expect(onIntent).toHaveBeenLastCalledWith({ ...using, used: 1 });
    const line = within(card()).getByRole('status', { name: 'Last spell change' });
    expect(line).toHaveTextContent('Used Shield');
    await user.click(within(line).getByRole('button', { name: 'Undo' }));
    expect(onIntent).toHaveBeenLastCalledWith({ ...using, used: 0 });
    expect(ribbon()).toHaveTextContent('Sending Spells…');
  });

  it("marks their Reaction with a spell that uses one, during another's turn, and Undo gives both back", async () => {
    const user = userEvent.setup();
    const reacting = { ...shield, reaction: true };
    const { onIntent } = renderController({
      creature: { ...wolf, spellsAndAbilities: [reacting] },
    });
    await user.click(within(card()).getByRole('button', { name: 'Use Shield' }));
    const reaction = { op: 'setReactionUsed', creatureId: 1 };
    expect(onIntent).toHaveBeenLastCalledWith({ ...reaction, used: true });
    const line = within(card()).getByRole('status', { name: 'Last spell change' });
    expect(line).toHaveTextContent('Used Shield · Reaction used');
    await user.click(within(line).getByRole('button', { name: 'Undo' }));
    expect(onIntent).toHaveBeenCalledWith({ ...reaction, used: false });
    expect(onIntent).toHaveBeenCalledWith({
      op: 'setLimitedUseUsed',
      creatureId: 1,
      limitedUseId: 4,
      used: 0,
    });
  });

  it('shows the box in the change form as a use would mark it, whatever the SRD says', async () => {
    const user = userEvent.setup();
    renderController({ creature: { ...wolf, spellsAndAbilities: [shield] } });
    await user.click(within(card()).getByRole('button', { name: 'Shield details' }));
    const details = screen.getByRole('dialog', { name: 'Shield' });
    await within(details).findByText(/barrier/);
    await user.click(within(details).getByRole('button', { name: 'Change' }));
    expect(within(details).getByRole('checkbox', { name: 'Uses a Reaction' })).not.toBeChecked();
  });

  it('ticks Uses a Reaction from the change form', async () => {
    const user = userEvent.setup();
    const parry: LimitedUse = { ...shield, name: 'Parry', spells: [] };
    const { onIntent } = renderController({ creature: { ...wolf, spellsAndAbilities: [parry] } });
    await user.click(within(card()).getByRole('button', { name: 'Parry details' }));
    const details = screen.getByRole('dialog', { name: 'Parry' });
    await user.click(within(details).getByRole('button', { name: 'Change' }));
    await user.click(within(details).getByRole('checkbox', { name: 'Uses a Reaction' }));
    await user.click(within(details).getByRole('button', { name: 'Save' }));
    expect(onIntent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        op: 'changeSpell',
        creatureId: 1,
        change: expect.objectContaining({ reaction: true }),
      }),
    );
  });

  it('looks up a spell’s SRD text and its monster’s notes on the Controller’s own device', async () => {
    const user = userEvent.setup();
    const sense: ControlledCreature['spellsAndAbilities'] = [
      {
        id: 2,
        name: 'Detect Evil and Good',
        usedAs: 'atWill',
        level: 1,
        srdSpell: 'detect-evil-and-good',
        srdMonster: 'couatl',
        description: 'Before every door.',
      },
    ];
    renderController({ creature: { ...wolf, spellsAndAbilities: sense } });
    await user.click(within(card()).getByRole('button', { name: 'Detect Evil and Good details' }));
    const dialog = screen.getByRole('dialog', { name: 'Detect Evil and Good' });
    expect(dialog).toHaveTextContent('Before every door.');
    const srd = within(dialog).getByRole('region', { name: 'From the SRD' });
    expect(await within(srd).findByText(/you sense the location of any Aberration/)).toBeVisible();
    expect(within(dialog).getByRole('note', { name: 'From its stat block' })).toHaveTextContent(
      'Self only',
    );
  });

  it('sends what was typed about a spell it adds', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    const panel = await openTab(user, 'At will');
    await user.type(within(panel).getByRole('combobox', { name: 'Spell' }), 'Howl');
    await user.type(
      within(panel).getByRole('textbox', { name: 'Custom Description (Optional)' }),
      'Loud.',
    );
    await user.click(within(panel).getByRole('button', { name: 'Add' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'addSpell',
      creatureId: 1,
      spell: { name: 'Howl', usedAs: 'atWill', level: null, description: 'Loud.' },
    });
  });

  it('adds a spell from the dialog, typed as homebrew', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    const panel = await openTab(user, 'Limited');
    await user.type(within(panel).getByRole('combobox', { name: 'Spell or ability' }), 'Bless');
    await user.click(within(panel).getByRole('button', { name: 'Add' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'addSpell',
      creatureId: 1,
      spell: {
        name: 'Bless',
        usedAs: 'limitedUse',
        level: null,
        limit: { type: 'perDay' },
        total: 1,
      },
    });
  });

  it('changes a spell, and removes it and puts it back, by id', async () => {
    const user = userEvent.setup();
    // Unticked by hand: the SRD, which casts Shield as a Reaction, doesn't tick it.
    const unticked = { ...shield, spells: [{ ...shield.spells[0], reaction: false }] };
    const { onIntent } = renderController({
      creature: { ...wolf, spellsAndAbilities: [unticked] },
    });
    await user.click(within(card()).getByRole('button', { name: 'Shield details' }));
    let details = screen.getByRole('dialog', { name: 'Shield' });
    await user.click(within(details).getByRole('button', { name: 'Change' }));
    await user.selectOptions(within(details).getByRole('combobox', { name: 'Limit' }), 'Per rest');
    await user.click(within(details).getByRole('button', { name: 'Save' }));
    expect(onIntent).toHaveBeenLastCalledWith({
      op: 'changeSpell',
      creatureId: 1,
      spellId: 3,
      change: {
        usedAs: 'limitedUse',
        level: 1,
        limit: { type: 'perRest' },
        total: 2,
        description: '',
      },
    });
    await user.click(within(card()).getByRole('button', { name: 'Shield details' }));
    details = screen.getByRole('dialog', { name: 'Shield' });
    await user.click(within(details).getByRole('button', { name: 'Remove' }));
    expect(onIntent).toHaveBeenLastCalledWith({ op: 'removeSpell', creatureId: 1, spellId: 3 });
    const line = within(card()).getByRole('status', { name: 'Last spell change' });
    await user.click(within(line).getByRole('button', { name: 'Undo' }));
    expect(onIntent).toHaveBeenLastCalledWith({ op: 'undoRemoval', creatureId: 1, spellId: 3 });
  });

  const howl: LimitedUse = {
    id: 6,
    name: 'Howl',
    usedAs: 'limitedUse',
    limit: { type: 'recharge', from: 5 },
    total: 1,
    used: 1,
    spells: [],
  };
  const prompted = { ...wolf, spellsAndAbilities: [howl], rechargePrompts: [6] };

  it("sees its spent Recharge's prompt, and sends the d6 their device rolled", async () => {
    const user = userEvent.setup();
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const { onIntent } = renderController({ creature: prompted });
    const prompt = within(card()).getByRole('group', { name: 'Recharge Howl' });
    await user.click(within(prompt).getByRole('button', { name: 'Roll d6' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'answerRecharge',
      creatureId: 1,
      limitedUseId: 6,
      roll: 6,
    });
    expect(within(card()).getByRole('status', { name: 'Last spell change' })).toHaveTextContent(
      'Rolled 6 for Howl: sent to the Dungeon Master',
    );
    vi.restoreAllMocks();
  });

  it('sends Not now without rolling', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ creature: prompted });
    await user.click(within(card()).getByRole('button', { name: 'Not now' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'answerRecharge',
      creatureId: 1,
      limitedUseId: 6,
      roll: null,
    });
  });

  it('sees no prompt for a Recharge its part does not say is asking', async () => {
    renderController({ creature: { ...prompted, rechargePrompts: undefined } });
    expect(within(card()).queryByRole('group', { name: 'Recharge Howl' })).toBeNull();
  });

  it('greys out the prompt while the Dungeon Master is away', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ status: 'waiting', creature: prompted });
    const roll = within(card()).getByRole('button', { name: 'Roll d6' });
    expect(roll).toHaveAttribute('aria-disabled', 'true');
    await user.click(roll);
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('adds a homebrew ability from the Limited tab', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    const panel = await openTab(user, 'Limited');
    await user.type(within(panel).getByRole('combobox', { name: 'Spell or ability' }), 'Howl');
    await user.selectOptions(within(panel).getByRole('combobox', { name: 'Add as' }), 'Ability');
    expect(within(panel).queryByRole('combobox', { name: 'Level' })).toBeNull();
    await user.click(within(panel).getByRole('button', { name: 'Add' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'addAbility',
      creatureId: 1,
      ability: { name: 'Howl', limit: { type: 'perDay' }, total: 1 },
    });
  });

  it("offers its monster's abilities, but none behind an Alias", async () => {
    const user = userEvent.setup();
    const search = async () => {
      const panel = await openTab(user, 'Limited');
      await user.type(within(panel).getByRole('combobox', { name: 'Spell or ability' }), 'Fire');
      return panel;
    };
    const own = renderController({ creature: { ...wolf, srdMonster: 'adult-red-dragon' } });
    const panel = await search();
    const results = (p: HTMLElement) =>
      within(p).getByRole('listbox', { name: 'Spell and ability search results', hidden: true });
    expect(await within(results(panel)).findByText('Fire Breath')).toBeInTheDocument();
    own.unmountAll();

    renderController({ creature: { ...wolf, aliased: true } });
    const aliased = await search();
    await within(results(aliased)).findByText('Fireball');
    expect(within(results(aliased)).queryByText('Fire Breath')).toBeNull();
  });

  it('offers no Legendary or Resistance tabs: they are the Dungeon Master’s alone', async () => {
    const user = userEvent.setup();
    renderController();
    await openMenu(user, 'Spells & Abilities');
    const dialog = screen.getByRole('dialog', { name: 'Spells & Abilities for Wolf' });
    const tabs = within(dialog)
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(tabs).toEqual(['Leveled', 'Slots', 'Limited', 'At will']);
  });

  it('removes a spell from its tab’s list, and its Undo on the card sends it back', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ creature: { ...wolf, spellsAndAbilities: [shield] } });
    const dialog = await openTab(user, 'Limited');
    await user.click(within(dialog).getByRole('button', { name: 'Spells & Abilities (1)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Remove Shield' }));
    expect(onIntent).toHaveBeenLastCalledWith({ op: 'removeSpell', creatureId: 1, spellId: 3 });
    const line = within(card()).getByRole('status', { name: 'Last spell change' });
    await user.click(within(line).getByRole('button', { name: 'Undo' }));
    expect(onIntent).toHaveBeenLastCalledWith({ op: 'undoRemoval', creatureId: 1, spellId: 3 });
  });

  it('adds a note from Notes', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await openMenu(user, 'Notes');
    await user.type(
      within(card()).getByRole('combobox', { name: 'add note for Wolf' }),
      'Hunter’s Mark on Goblin 2',
    );
    await user.click(within(card()).getByRole('button', { name: 'Add Note' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'addNote',
      creatureId: 1,
      text: 'Hunter’s Mark on Goblin 2',
    });
    expect(ribbon()).toHaveTextContent('Sending Notes…');
  });

  it('greys out the dots, pills, Spells & Abilities and Notes while the Dungeon Master is away', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({
      status: 'waiting',
      creature: { ...caster, spellsAndAbilities: [shield] },
    });
    const pip = within(card()).getByRole('button', { name: '2nd-level slot 1 of 3, available' });
    expect(pip).toHaveAttribute('aria-disabled', 'true');
    await user.click(pip);
    const use = within(card()).getByRole('button', { name: 'Use Shield' });
    expect(use).toHaveAttribute('aria-disabled', 'true');
    await user.click(use);
    for (const button of ['Spells & Abilities', 'Notes']) {
      expect(within(card()).getByRole('button', { name: button })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    }
    expect(onIntent).not.toHaveBeenCalled();
  });
});

describe('A Controller releases Control', () => {
  it('confirms in place, then sends the release', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await openMenu(user, 'More');
    await user.click(within(card()).getByRole('button', { name: 'Release Control…' }));
    const confirm = within(card()).getByRole('group', { name: 'Release Control of Wolf?' });
    expect(confirm).toHaveTextContent(
      "Release Control of Wolf? You can't undo this: only the Dungeon Master can give it back",
    );
    expect(onIntent).not.toHaveBeenCalled();
    await user.click(within(confirm).getByRole('button', { name: 'Release Control' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({ op: 'releaseControl', creatureId: 1 });
  });

  it('keeps Control when the Player thinks better of it', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await openMenu(user, 'More');
    await user.click(within(card()).getByRole('button', { name: 'Release Control…' }));
    await user.click(within(card()).getByRole('button', { name: 'Keep it' }));
    expect(within(card()).queryByRole('group', { name: 'Release Control of Wolf?' })).toBeNull();
    expect(within(card()).getByRole('button', { name: 'Release Control…' })).toBeInTheDocument();
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('says what other Players can’t see of the Creature', async () => {
    const user = userEvent.setup();
    renderController({ creature: { ...wolf, shownToPlayers: false } });
    await openMenu(user, 'More');
    expect(card()).toHaveTextContent(
      'Hidden from other Players: only you and the Dungeon Master see it.',
    );
  });

  it('says when only its HP is hidden from other Players', async () => {
    const user = userEvent.setup();
    renderController();
    await openMenu(user, 'More');
    expect(card()).toHaveTextContent('Its HP is hidden from other Players.');
  });
});

describe('After a release', () => {
  it('tells the Player they released Control, not that the Dungeon Master took it', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn(() => true);
    const app = (view: ControllerView) => (
      <PlayerApp
        battleId="B"
        onRetry={null}
        view={view}
        onIntent={onIntent}
        status="live"
        battle={shared()}
      />
    );
    const { rerender } = render(app({ creatures: [wolf] }));
    await openMenu(user, 'More');
    await user.click(within(card()).getByRole('button', { name: 'Release Control…' }));
    await user.click(within(card()).getByRole('button', { name: 'Release Control' }));
    rerender(app({ creatures: [] }));
    expect(screen.getByRole('status', { name: 'Control' })).toHaveTextContent(
      'You released Control of Wolf',
    );
  });
});
