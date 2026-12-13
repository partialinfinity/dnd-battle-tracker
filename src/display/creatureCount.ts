/** A count of Creatures, as text: "1 Creature", "3 Creatures". */
export function formatCreatureCount(count: number) {
  return `${count} Creature${count === 1 ? '' : 's'}`;
}
