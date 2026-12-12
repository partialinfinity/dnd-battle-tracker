import { calculateAbilityModifier } from './characterSheet';
import { getMonster as getMonsterClient, type MonsterStats } from '../client/dnd5eapi';

function getArmorClassValue(armorClass: MonsterStats['armor_class']) {
  const armorClassValid = Array.isArray(armorClass) && armorClass.length > 0;
  return armorClassValid ? armorClass[0].value : null;
}

class Monster {
  stats: MonsterStats;
  name: string;
  hp?: number;
  hpRoll?: string;
  dexterity?: number;
  dexterityModifier: number;
  armorClass: number | null;

  constructor(monster: { name: string }, data: MonsterStats) {
    const {
      name,
      hit_points: hp,
      hit_points_roll: hpRoll,
      dexterity,
      armor_class: armorClass,
    } = data;

    this.stats = data;
    this.name = name || monster.name;
    this.hp = hp;
    this.hpRoll = hpRoll;
    this.dexterity = dexterity;
    this.dexterityModifier = calculateAbilityModifier(dexterity);
    this.armorClass = getArmorClassValue(armorClass);
  }
}

export type { Monster };

export default async function getMonster(monster: { name: string; url?: string }) {
  const data = await getMonsterClient(monster);
  return new Monster(monster, data);
}
