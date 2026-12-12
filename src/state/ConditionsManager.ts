import getSecondsElapsed from './TimeManager';
import conditionsData, { isConditionName } from '../domain/conditions';
import type { Condition } from '../domain/types';

type CreatureWithConditions = { conditions: Condition[]; id: number };

function conditionExists(conditionId: string, creatureId: number, existingConditions: Condition[]) {
  const validIds = [conditionId, `${conditionId}-${creatureId}`];

  return (
    existingConditions.findIndex((existingCondition) => validIds.includes(existingCondition.id)) >
    -1
  );
}

export function addCondition(
  conditionToAdd: string,
  creature: CreatureWithConditions,
  round: number,
) {
  const { conditions: existingConditions, id: creatureId } = creature;

  if (!isConditionName(conditionToAdd)) {
    return existingConditions;
  }

  const { text, url, id } = conditionsData[conditionToAdd];
  const newConditionId = `${id}-${creatureId}`;

  if (conditionExists(id, creatureId, existingConditions)) {
    return existingConditions;
  }

  const newCondition = {
    text,
    appliedAtRound: round,
    appliedAtSeconds: getSecondsElapsed(round),
    url,
    id: newConditionId,
  };
  return [...existingConditions, newCondition];
}

export function removeCondition(conditionToRemove: string, creature: { conditions: Condition[] }) {
  return creature.conditions.filter(({ text }) => text !== conditionToRemove);
}
