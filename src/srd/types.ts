// The SRD in the tracker's own terms. Nothing here is specific to a provider:
// an id means something only to the module that gave it out.

export type MonsterSummary = { id: string; name: string };

export type SpellSummary = { id: string; name: string };

/** A spell as a monster casts it: its SRD id, and the level the monster casts it at. */
export type MonsterSpell = { name: string; srdSpell: string | null; level: number | null };

/** A limit on casting: one spell, or several that share their uses ("A / B"). */
export type SpellsPerDay = { name: string; times: number; spells: MonsterSpell[] };

export type MonsterStats = {
  id: string;
  name: string;
  hitPoints: number | null;
  hitPointsRoll: string | null;
  armorClass: number | null;
  initiativeModifier: number | null;
  spellsPerDay: SpellsPerDay[];
};
