import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { Drama, EyeOff, Lock, ScrollText, Shield } from 'lucide-react';
import CreatureHeader from '../CreatureHeader';
import StatChip from './StatChip';
import InitiativeField from './InitiativeField';
import TieControls, { type TiePosition } from './TieControls';
import { initiativeFieldId } from '../../page/initiativeFocus';
import DragonHeadIcon from '../../glyphs/DragonHeadIcon';
import ExternalLink from '../../page/ExternalLink';
import { getRawName } from '../../../state/CreatureManager';
import type { DisplayedCreature, Creature } from '../../../domain/types';
import type { CreatureManagement } from '../../app/creatureManagement';

const markerIcon = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const;

const ACTIVE_INITIATIVE = "The Active Creature's initiative can't change during its turn";
const SELECTED = 'Unselect this Creature to edit it on its own';

/** The stat block, or a D&D Beyond search for the Creature's name. */
function StatBlockLink({ name, statBlock }: { name: string; statBlock?: string | null }) {
  const rawName = getRawName(name);
  const url =
    statBlock ??
    `https://www.dndbeyond.com/monsters?filter-search=${encodeURIComponent(rawName)}&sort=cr`;
  const label = statBlock ? `${name} stat block` : `Search ${rawName} on D&D Beyond`;
  return (
    <ExternalLink
      url={url}
      className="card-icon-button"
      ariaLabel={label}
      title={statBlock ? 'Stat block' : 'Search D&D Beyond'}
    >
      {statBlock ? (
        <ScrollText size={18} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <DragonHeadIcon size={20} />
      )}
    </ExternalLink>
  );
}

/**
 * The card's header row: select checkbox · name, with Hidden from Players and
 * Locked markers · stat-block link · AC and Init chips, edited in place.
 */
export default function CardHeader({
  creature,
  active,
  expanded,
  expandHandler,
  focused,
  multiColumn,
  creatureManagement,
  round = 0,
  tie = null,
  onInitiativeEntered,
}: {
  creature: DisplayedCreature;
  active: boolean;
  expanded: boolean;
  expandHandler: () => void;
  focused: boolean;
  multiColumn: boolean;
  /** Absent in a Player Session, which only reads the card. */
  creatureManagement?: CreatureManagement;
  round?: number;
  /** Where the Creature sits in a tie on initiative, if it is tied. */
  tie?: TiePosition | null;
  /** After Enter or Tab commits the round-0 initiative field. */
  onInitiativeEntered?: () => void;
}) {
  const { id, name, armorClass, initiative } = creature;
  const dmCreature = creatureManagement ? (creature as Creature) : null;
  const checkboxRef = useRef<HTMLInputElement>(null);
  const selected = !!dmCreature?.selected;

  // Selecting a Creature redraws the list: keep focus on its checkbox.
  useEffect(() => {
    if (selected) checkboxRef.current?.focus();
  }, [selected]);

  const readOnly = !creatureManagement;
  const initiativeBlocked = active ? ACTIVE_INITIATIVE : selected ? SELECTED : undefined;

  return (
    <div className="card-header">
      {dmCreature && creatureManagement && (
        <input
          type="checkbox"
          ref={checkboxRef}
          className="card-checkbox"
          aria-label={`Select ${name}`}
          checked={selected}
          onChange={() => creatureManagement.toggleSelect(id)}
          onKeyDown={(e) => {
            // Enter selects too, as it did when Select was a button.
            if (e.key === 'Enter') {
              e.preventDefault();
              creatureManagement.toggleSelect(id);
            }
          }}
        />
      )}
      <div className="card-header--name">
        <CreatureHeader
          creature={creature}
          active={active}
          expanded={expanded}
          expandHandler={expandHandler}
          focused={focused}
          multiColumn={multiColumn}
        />
        {dmCreature && !dmCreature.shared && (
          <span className="card-marker" title="Hidden from Players">
            <EyeOff {...markerIcon} />
            <span className="visually-hidden">Hidden from Players</span>
          </span>
        )}
        {dmCreature?.locked && (
          <span className="card-marker" title="Locked">
            <Lock {...markerIcon} size={15} />
            <span className="visually-hidden">Locked</span>
          </span>
        )}
        {dmCreature && <StatBlockLink name={name} statBlock={dmCreature.statBlock} />}
        {dmCreature?.alias && (
          <p className="card-alias">
            <Drama {...markerIcon} size={14} />
            <span className="visually-hidden">Alias, what Players see: </span>
            {dmCreature.alias}
          </p>
        )}
      </div>
      <div className="card-header--chips">
        <StatChip
          label="AC"
          name={name}
          value={armorClass}
          icon={<Shield size={16} strokeWidth={1.75} aria-hidden="true" />}
          readOnly={readOnly}
          min={0}
          blockedReason={selected ? SELECTED : undefined}
          onCommit={(value) => creatureManagement?.addArmorClassToCreature(id, value)}
        />
        {dmCreature && creatureManagement && round === 0 ? (
          <InitiativeField
            id={id}
            name={name}
            initiative={initiative}
            modifier={dmCreature.initiativeModifier}
            disabled={selected ? SELECTED : undefined}
            onCommit={(value) => {
              // Commit now, so the next field missing is in the list to focus.
              flushSync(() => creatureManagement.enterInitiative(id, value));
            }}
            onEntered={() => onInitiativeEntered?.()}
          />
        ) : (
          <StatChip
            label="Init"
            name={name}
            id={readOnly ? undefined : initiativeFieldId(id)}
            value={initiative}
            readOnly={readOnly}
            blockedReason={initiativeBlocked}
            onCommit={(value) => creatureManagement?.addInitiativeToCreature(id, value)}
          />
        )}
        {tie && (
          <TieControls
            name={name}
            tie={tie}
            onMove={
              creatureManagement && !selected
                ? (direction) => creatureManagement.moveInTie(id, direction)
                : undefined
            }
          />
        )}
      </div>
    </div>
  );
}
