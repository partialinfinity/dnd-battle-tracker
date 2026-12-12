import React, { type ComponentType, type RefObject } from 'react';
import { CreatureMenuButton, CreatureMenuToolMenu } from './tool-menus/creatureMenu';
import StatusTool from './tools/StatusTool';
import { InitiativeButton, InitiativeToolMenu } from './tool-menus/initiative';
import { ConditionsButton, ConditionsToolMenu } from './tool-menus/conditions';
import { NotesButton, NotesToolMenu } from './tool-menus/notes';
import { HpButton, HpToolMenu } from './tool-menus/hp';
import { SpellcastingButton, SpellcastingToolMenu } from './tool-menus/spellcasting';
import { AcButton, AcToolMenu } from './tool-menus/ac';
import SelectTool from './tools/SelectTool';
import type { Creature } from '../../../domain/types';
import type { CreatureManagement } from '../../app/creatureManagement';

/** The props the creature toolbar gives each of its buttons. */
export type ToolButtonProps = {
  creature: Creature;
  active: boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
  focused: boolean;
  onFocus: () => void;
  onClick: () => void;
  tabIndex: number;
  toolMenuId: string;
  toolMenuExpanded: boolean;
  creatureManagement: CreatureManagement;
  closeToolMenu: () => void;
};

/** The props the creature toolbar gives the tool menu of the button selected. */
export type ToolMenuProps = {
  creature: Creature;
  creatureManagement: CreatureManagement;
  active: boolean;
  toolMenuId: string;
};

export type ToolbarButton = {
  Button: ComponentType<ToolButtonProps>;
  ToolMenu?: ComponentType<ToolMenuProps>;
  ref: RefObject<HTMLButtonElement | null>;
  key: (id: number) => string;
};

export default function getToolbar(): ToolbarButton[] {
  return [
    {
      Button: SelectTool,
      ref: React.createRef(),
      key: (id) => `${id}-select`,
    },
    {
      Button: CreatureMenuButton,
      ToolMenu: CreatureMenuToolMenu,
      ref: React.createRef(),
      key: (id) => `${id}-menu`,
    },
    {
      Button: InitiativeButton,
      ToolMenu: InitiativeToolMenu,
      ref: React.createRef(),
      key: (id) => `${id}-initiative`,
    },
    {
      Button: StatusTool,
      ref: React.createRef(),
      key: (id) => `${id}-kill`,
    },
    {
      Button: HpButton,
      ToolMenu: HpToolMenu,
      ref: React.createRef(),
      key: (id) => `${id}-hp`,
    },
    {
      Button: AcButton,
      ToolMenu: AcToolMenu,
      ref: React.createRef(),
      key: (id) => `${id}-ac`,
    },
    {
      Button: ConditionsButton,
      ToolMenu: ConditionsToolMenu,
      ref: React.createRef(),
      key: (id) => `${id}-conditions`,
    },
    {
      Button: NotesButton,
      ToolMenu: NotesToolMenu,
      ref: React.createRef(),
      key: (id) => `${id}-notes`,
    },
    {
      Button: SpellcastingButton,
      ToolMenu: SpellcastingToolMenu,
      ref: React.createRef(),
      key: (id) => `${id}-spellcasting`,
    },
  ];
}
