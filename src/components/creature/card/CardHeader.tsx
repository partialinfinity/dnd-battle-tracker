import { useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Drama, EyeOff, Lock, ScrollText, Shield } from 'lucide-react';
import CreatureHeader from '../CreatureHeader';
import StatChip from './StatChip';
import ReactionChip from './ReactionChip';
import ControllerPill from './ControllerPill';
import ReleaseRibbon from './ReleaseRibbon';
import InitiativeField from './InitiativeField';
import TieControls, { type TiePosition } from './TieControls';
import { initiativeFieldId } from '../../page/initiativeFocus';
import DragonHeadIcon from '../../glyphs/DragonHeadIcon';
import ExternalLink from '../../page/ExternalLink';
import { getRawName } from '../../../state/CreatureManager';
import { monsterSearchUrl } from '../../../client/dndBeyond';
import { listMonsters } from '../../../srd';
import SrdContext from '../../app/SrdContext';
import type { DisplayedCreature, Creature } from '../../../domain/types';
import type { CreatureManagement } from '../../app/creatureManagement';
import { AWAY, controllerEdits, type ControllerMode } from '../../player/controllerMode';

const markerIcon = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const;

const ACTIVE_INITIATIVE = "The Active Creature's initiative can't change during its turn";

/** The SRD's name for a monster, from the list this device keeps: null until it is known. */
function useSrdMonsterName(srdMonster: string | null | undefined) {
  const loadsSrd = useContext(SrdContext);
  const [found, setFound] = useState<{ id: string; name: string | null } | null>(null);
  useEffect(() => {
    if (!srdMonster || !loadsSrd) return undefined;
    let stale = false;
    listMonsters().then(
      (monsters) => {
        const monster = monsters.find(({ id }) => id === srdMonster);
        if (!stale) setFound({ id: srdMonster, name: monster?.name ?? null });
      },
      () => {},
    );
    return () => {
      stale = true;
    };
  }, [srdMonster, loadsSrd]);
  return found && found.id === srdMonster ? found.name : null;
}

/**
 * The stat block of a Creature from the SRD, or a D&D Beyond search for its
 * name. The link is built here, on each device, never saved or sent.
 */
function StatBlockLink({ name, srdMonster }: { name: string; srdMonster?: string | null }) {
  const rawName = getRawName(name);
  const srdName = useSrdMonsterName(srdMonster);
  const statBlock = !!srdMonster;
  // Until the SRD's name is known, or offline with no list kept, the Creature's own name.
  const url = statBlock
    ? monsterSearchUrl(srdName ?? rawName)
    : `https://www.dndbeyond.com/monsters?filter-search=${encodeURIComponent(rawName)}&sort=cr`;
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
 * Locked markers · stat-block link · Controller pill, while shared · Reaction,
 * AC and Init chips, edited in place.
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
  controller,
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
  /**
   * On a Controller's own card: the Reaction, AC and Init chips send their edits,
   * greyed out while the Dungeon Master is away (ADR 0004).
   */
  controller?: ControllerMode;
}) {
  const { id, name, armorClass, initiative } = creature;
  const dmCreature = creatureManagement ? (creature as Creature) : null;
  const checkboxRef = useRef<HTMLInputElement>(null);
  const selected = !!dmCreature?.selected;

  // Selecting a Creature redraws the list: keep focus on its checkbox.
  useEffect(() => {
    if (selected) checkboxRef.current?.focus();
  }, [selected]);

  const edits = creatureManagement ?? (controller && controllerEdits(controller));
  const readOnly = !edits;
  const away = controller?.away ? AWAY : undefined;
  const initiativeBlocked = away ?? (active ? ACTIVE_INITIATIVE : undefined);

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
        {dmCreature && !dmCreature.shownToPlayers && (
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
        {dmCreature && <StatBlockLink name={name} srdMonster={dmCreature.srdMonster} />}
        {dmCreature && <ControllerPill creature={dmCreature} />}
        {dmCreature && <ReleaseRibbon creatureId={id} name={name} />}
        {dmCreature?.alias && (
          <p className="card-alias">
            <Drama {...markerIcon} size={14} />
            <span className="visually-hidden">Alias, what Players see: </span>
            {dmCreature.alias}
          </p>
        )}
      </div>
      <div className="card-header--chips">
        {/* The Dungeon Master's and its Controller's alone: other Players aren't sent it. */}
        {edits && (
          <ReactionChip
            creature={creature}
            blockedReason={away}
            onChange={(used) => edits.setReactionUsed(id, used)}
          />
        )}
        <StatChip
          label="AC"
          name={name}
          value={armorClass}
          icon={<Shield size={16} strokeWidth={1.75} aria-hidden="true" />}
          readOnly={readOnly}
          blockedReason={away}
          min={0}
          onCommit={(value) => edits?.addArmorClassToCreature(id, value)}
        />
        {dmCreature && creatureManagement && round === 0 ? (
          <InitiativeField
            id={id}
            name={name}
            initiative={initiative}
            modifier={dmCreature.initiativeModifier}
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
            onCommit={(value) => edits?.addInitiativeToCreature(id, value)}
          />
        )}
        {tie && (
          <TieControls
            name={name}
            tie={tie}
            onMove={
              creatureManagement
                ? (direction) => creatureManagement.moveInTie(id, direction)
                : undefined
            }
          />
        )}
      </div>
    </div>
  );
}
