// The SRD in the tracker's own terms. Nothing here is specific to a provider:
// an id means something only to the module that gave it out.

export type MonsterSummary = { id: string; name: string };

export type SpellSummary = { id: string; name: string };

/** A limit on casting: one spell, or several that share their uses. */
export type SpellsPerDay = { name: string; times: number };

export type MonsterStats = {
  id: string;
  name: string;
  hitPoints: number | null;
  hitPointsRoll: string | null;
  armorClass: number | null;
  initiativeModifier: number | null;
  spellsPerDay: SpellsPerDay[];
};
