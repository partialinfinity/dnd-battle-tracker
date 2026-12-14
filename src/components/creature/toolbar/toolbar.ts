import type { ControllerMode } from '../../player/controllerMode';
import type { Creature } from '../../../domain/types';
import type { CreatureManagement } from '../../app/creatureManagement';

/** The props the creature toolbar gives the tool menu that is open. */
export type ToolMenuProps = {
  creature: Creature;
  creatureManagement: CreatureManagement;
  active: boolean;
  toolMenuId: string;
  /** On a Controller's own card: only what their intents cover (ADR 0004). */
  controller?: ControllerMode;
};
