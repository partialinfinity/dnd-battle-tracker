export type ConditionData = { text: string; id: string; url: string };

const conditionsData = {
  Blinded: {
    text: 'Blinded',
    id: 'blinded',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Blinded',
  },
  Charmed: {
    text: 'Charmed',
    id: 'charmed',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Charmed',
  },
  Deafened: {
    text: 'Deafened',
    id: 'deafened',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Deafened',
  },
  Exhaustion: {
    text: 'Exhaustion',
    id: 'exhaustion',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Exhaustion',
  },
  Frightened: {
    text: 'Frightened',
    id: 'frightened',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Frightened',
  },
  Grappled: {
    text: 'Grappled',
    id: 'grappled',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Grappled',
  },
  Incapacitated: {
    text: 'Incapacitated',
    id: 'incapacitated',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Incapacitated',
  },
  Invisible: {
    text: 'Invisible',
    id: 'invisible',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Invisible',
  },
  Paralyzed: {
    text: 'Paralyzed',
    id: 'paralyzed',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Paralyzed',
  },
  Petrified: {
    text: 'Petrified',
    id: 'petrified',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Petrified',
  },
  Poisoned: {
    text: 'Poisoned',
    id: 'poisoned',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Poisoned',
  },
  Prone: {
    text: 'Prone',
    id: 'prone',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Prone',
  },
  Restrained: {
    text: 'Restrained',
    id: 'restrained',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Restrained',
  },
  Stunned: {
    text: 'Stunned',
    id: 'stunned',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Stunned',
  },
  Unconscious: {
    text: 'Unconscious',
    id: 'unconscious',
    url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Unconscious',
  },
};

export type ConditionName = keyof typeof conditionsData;

export function isConditionName(name: unknown): name is ConditionName {
  return typeof name === 'string' && Object.hasOwn(conditionsData, name);
}

export default conditionsData satisfies Record<string, ConditionData>;

const urls: ReadonlyMap<string, string> = new Map(
  Object.values(conditionsData).map(({ id, url }) => [id, url]),
);

/**
 * A Condition's link, from the built-in list by its id ("blinded", or
 * "blinded-3" on Creature 3): null for one that isn't in the list. Links are
 * never saved or sent, so each device builds its own.
 */
export function conditionUrl(id: string | undefined): string | null {
  if (!id) return null;
  return urls.get(id) ?? urls.get(id.replace(/-\d+$/, '')) ?? null;
}
