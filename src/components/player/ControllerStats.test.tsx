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
  const { rerender } = render(app(status));
  return { onIntent, setStatus: (now: PlayerViewStatus) => rerender(app(now)) };
}

const card = () => screen.getByRole('region', { name: /^Wolf/ });
const ribbon = () => card().querySelector('.control-ribbon') as HTMLElement;

async function openMenu(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(within(card()).getByRole('button', { name: label }));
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

  it('sets a level’s slots from Spellcasting', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController();
    await openMenu(user, 'Spellcasting');
    await user.click(within(card()).getByRole('button', { name: 'More 1st-level slots' }));
    expect(onIntent).toHaveBeenCalledExactlyOnceWith({
      op: 'setTotalSpellSlots',
      creatureId: 1,
      level: '1st',
      slots: 1,
    });
  });

  it('adds a spell, sets its uses per day and spends one, each by id', async () => {
    const user = userEvent.setup();
    const shield: LimitedUse = {
      id: 4,
      name: 'Shield',
      usedAs: 'limitedUse',
      limit: { type: 'perDay' },
      total: 2,
      used: 0,
      spells: [{ id: 3, name: 'Shield' }],
    };
    const { onIntent } = renderController({ creature: { ...wolf, spellsAndAbilities: [shield] } });
    await user.click(within(card()).getByRole('button', { name: 'Shield use 1 of 2, available' }));
    expect(onIntent).toHaveBeenLastCalledWith({
      op: 'setLimitedUseUsed',
      creatureId: 1,
      limitedUseId: 4,
      used: 1,
    });
    await openMenu(user, 'Spellcasting');
    await user.click(within(card()).getByRole('button', { name: 'More Shield uses per day' }));
    expect(onIntent).toHaveBeenLastCalledWith({
      op: 'setUsesPerDay',
      creatureId: 1,
      spellId: 3,
      uses: 3,
    });
    await user.type(within(card()).getByRole('combobox', { name: 'Add spells for Wolf' }), 'Bless');
    await user.click(within(card()).getByRole('button', { name: 'Add spell' }));
    expect(onIntent).toHaveBeenLastCalledWith({ op: 'addSpell', creatureId: 1, spell: 'Bless' });
    expect(ribbon()).toHaveTextContent('Sending Spells…');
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

  it('greys out the pips, Spellcasting and Notes while the Dungeon Master is away', async () => {
    const user = userEvent.setup();
    const { onIntent } = renderController({ status: 'waiting', creature: caster });
    const pip = within(card()).getByRole('button', { name: '2nd-level slot 1 of 3, available' });
    expect(pip).toHaveAttribute('aria-disabled', 'true');
    await user.click(pip);
    for (const menu of ['Spellcasting', 'Notes']) {
      expect(within(card()).getByRole('button', { name: menu })).toHaveAttribute(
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
