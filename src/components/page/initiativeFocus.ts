// Where focus goes while the Dungeon Master enters initiative: the card's
// initiative field (or Init chip), and then the start button.

export const START_BUTTON_ID = 'battle-next-button';

export function initiativeFieldId(creatureId: number) {
  return `initiative-${creatureId}`;
}

export function focusInitiative(creatureId: number) {
  document.getElementById(initiativeFieldId(creatureId))?.focus();
}

export function focusStartButton() {
  document.getElementById(START_BUTTON_ID)?.focus();
}
