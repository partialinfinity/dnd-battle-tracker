// Writes src/srd/initiativeBonuses.json: the initiative bonus of every monster
// dnd5eapi serves, which only Open5e publishes (ADR 0005). Rerun it when the
// SRD's monsters change:  node scripts/generate-initiative.ts

import { writeFileSync } from 'node:fs';

const MONSTERS = 'https://www.dnd5eapi.co/api/2024/monsters';
const CREATURES =
  'https://api.open5e.com/v2/creatures/?document__key=srd-2024&limit=100&fields=name,initiative_bonus';

type Creature = { name: string; initiative_bonus: number | null };

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return (await response.json()) as T;
}

const bonuses = new Map<string, number>();
let next: string | null = CREATURES;
while (next) {
  const page: { results: Creature[]; next: string | null } = await getJson(next);
  for (const { name, initiative_bonus: bonus } of page.results) {
    if (typeof bonus === 'number') bonuses.set(name, bonus);
  }
  next = page.next;
}

// dnd5eapi lists a shapeshifter once per form ("Vampire, Bat Form") and uses a
// typographic apostrophe: Open5e has one "Vampire", and "Will-o'-Wisp".
function bonusFor(name: string) {
  const plain = name.replaceAll('’', "'");
  return bonuses.get(plain) ?? bonuses.get(plain.split(',')[0]);
}

const { results } = await getJson<{ results: { index: string; name: string }[] }>(MONSTERS);
const unmatched = results.filter(({ name }) => bonusFor(name) === undefined);
if (unmatched.length > 0) {
  throw new Error(`No initiative bonus for: ${unmatched.map(({ name }) => name).join('; ')}`);
}

const table = Object.fromEntries(
  results
    .map(({ index, name }) => [index, bonusFor(name)] as const)
    .sort(([a], [b]) => a.localeCompare(b)),
);
writeFileSync(
  new URL('../src/srd/initiativeBonuses.json', import.meta.url),
  `${JSON.stringify(table, null, 2)}\n`,
);
console.log(`Wrote ${results.length} initiative bonuses`);
