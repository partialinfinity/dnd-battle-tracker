import { render, screen, within } from '@testing-library/react';
import PlayerApp from '../app/PlayerApp';
import type { ControlledCreature, ControllerView, SharedBattle } from '../../sharing/protocol';

const wellby = {
  id: 0,
  name: 'Wellby',
  initiative: 20,
  alive: true,
  conditions: [],
  notes: [],
  shownToPlayers: true as const,
  hitPointsShownToPlayers: false,
};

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
  armorClass: 13,
};

const owl: ControlledCreature = {
  ...wolf,
  id: 2,
  name: 'Owl',
  initiative: 12,
  shownToPlayers: false,
  hitPointsShownToPlayers: false,
  healthPoints: 3,
  maxHealthPoints: 3,
};

const battle: SharedBattle = {
  battleId: 'B',
  round: 0,
  creatures: [wellby, { ...wolf, shownToPlayers: true, healthPoints: undefined }],
  activeCreatureId: null,
};

const renderPlayer = (view: ControllerView | null, viewAwaited = false) => {
  const props = { battleId: 'B', status: 'live' as const, battle, onRetry: null };
  const result = render(<PlayerApp {...props} view={view} viewAwaited={viewAwaited} />);
  return {
    ...result,
    rerenderWith: (next: ControllerView | null, awaited = false) =>
      result.rerender(<PlayerApp {...props} view={next} viewAwaited={awaited} />),
  };
};

const card = (name: string) => screen.getByRole('region', { name: new RegExp(`^${name}`) });

describe("A Controller's own Creature", () => {
  it("shows the Dungeon Master's full card in its place, marked Yours, with its numbers", () => {
    renderPlayer({ creatures: [wolf] });
    const yours = card('Wolf');
    expect(yours).toHaveTextContent('Yours');
    expect(yours).toHaveTextContent('HP hidden from others');
    expect(yours).toHaveTextContent('AC 13');
    expect(yours).toHaveTextContent(/9\s*\/\s*11/);
    // Read-only in this slice, and never selectable.
    expect(within(yours).queryByRole('checkbox')).toBeNull();
    expect(within(yours).queryByRole('toolbar')).toBeNull();
  });

  it("leaves everyone else's Creatures as the Player card", () => {
    renderPlayer({ creatures: [wolf] });
    expect(card('Wellby')).not.toHaveTextContent('Yours');
  });

  it('shows a hidden Creature of theirs, marked hidden from others', () => {
    renderPlayer({ creatures: [wolf, owl] });
    expect(card('Owl')).toHaveTextContent('Hidden from others');
    const names = screen
      .getAllByRole('region')
      .map((region) => region.getAttribute('aria-label'))
      .filter((label) => ['Wellby', 'Wolf', 'Owl'].includes(label ?? ''));
    expect(names).toEqual(['Wellby', 'Wolf', 'Owl']);
  });
});

describe('Being granted or losing Control', () => {
  it('says so, and the card changes form in place', () => {
    const { rerenderWith } = renderPlayer(null);
    rerenderWith({ creatures: [wolf] });
    expect(screen.getByRole('status', { name: 'Control' })).toHaveTextContent(
      'The Dungeon Master gave you Control of Wolf',
    );
    expect(card('Wolf')).toHaveTextContent('Yours');

    rerenderWith(null);
    expect(screen.getByRole('status', { name: 'Control' })).toHaveTextContent(
      'The Dungeon Master took back Control of Wolf',
    );
    expect(card('Wolf')).not.toHaveTextContent('Yours');
  });

  it('says nothing about Control the Player already held when they reloaded', () => {
    const { rerenderWith } = renderPlayer(null, true);
    rerenderWith({ creatures: [wolf] });
    expect(screen.getByRole('status', { name: 'Control' })).toBeEmptyDOMElement();
  });

  it('says nothing about Control that arrives with the first battle', () => {
    const props = { battleId: 'B', status: 'connecting' as const, onRetry: null };
    const { rerender } = render(<PlayerApp {...props} battle={null} view={null} />);
    rerender(<PlayerApp {...props} status="live" battle={battle} view={{ creatures: [wolf] }} />);
    expect(screen.getByRole('status', { name: 'Control' })).toBeEmptyDOMElement();
    expect(card('Wolf')).toHaveTextContent('Yours');
  });
});
