import { render, screen } from '@testing-library/react';
import Condition from './Condition';
import { conditionUrl } from '../../domain/conditions';

const BLINDED = 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Blinded';

describe("A Condition's link", () => {
  it('is looked up from the built-in list by its id, on any Creature', () => {
    expect(conditionUrl('blinded')).toBe(BLINDED);
    expect(conditionUrl('blinded-12')).toBe(BLINDED);
  });

  it.each(['odd', 'odd-1', '__proto__', 'toString', '', undefined])(
    'is none for an id not in the list: %s',
    (id) => {
      expect(conditionUrl(id)).toBeNull();
    },
  );

  const show = (id: string | undefined) =>
    render(
      <Condition
        condition={{ text: 'Blinded', appliedAtRound: 0, appliedAtSeconds: 0, id }}
        round={1}
        secondsElapsed={6}
      />,
    );

  it('is built on this device, for a Player or Controller as for the Dungeon Master', () => {
    show('blinded-3');
    expect(screen.getByText('Blinded').closest('a')).toHaveAttribute('href', BLINDED);
  });

  it('is left out for a Condition not in the list', () => {
    show('odd-3');
    expect(screen.getByText('Blinded').closest('a')).not.toHaveAttribute('href');
  });
});
