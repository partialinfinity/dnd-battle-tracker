import { monsterSearchUrl } from './dndBeyond';

describe('monsterSearchUrl', () => {
  it("searches D&D Beyond for the monster's name", () => {
    expect(monsterSearchUrl('Goblin Boss')).toBe(
      'https://www.dndbeyond.com/monsters?filter-search=Goblin%20Boss&sort=cr',
    );
  });

  it("searches for a shapeshifter's name without its form", () => {
    expect(monsterSearchUrl('Vampire, Bat Form')).toBe(
      'https://www.dndbeyond.com/monsters?filter-search=Vampire&sort=cr',
    );
  });
});
