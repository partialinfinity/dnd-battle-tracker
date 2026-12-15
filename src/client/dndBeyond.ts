/** D&D Beyond's search for a monster: its stat block can't be linked by name. */
export function monsterSearchUrl(name: string) {
  // A shapeshifter's forms ("Vampire, Bat Form") share one stat block.
  const [monster] = name.split(',');
  return `https://www.dndbeyond.com/monsters?filter-search=${encodeURIComponent(monster)}&sort=cr`;
}
