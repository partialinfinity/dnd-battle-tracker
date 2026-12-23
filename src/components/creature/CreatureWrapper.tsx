import { memo, useRef, useState, type ReactNode } from 'react';
import CollapsedCreature from './CollapsedCreature';
import ExpandedCreature from './ExpandedCreature';
import CreatureToolbar from './toolbar/CreatureToolbar';
import CardHeader from './card/CardHeader';
import SpellLine, { useSpellLine } from './card/spells/SpellLine';
import SpellRows from './card/spells/SpellRows';
import SpellsDialog from './card/spells/SpellsDialog';
import type { TiePosition } from './card/TieControls';
import HitPointsBar from './card/HitPointsBar';
import ConditionChips from './card/ConditionChips';
import RechargePrompts from './card/RechargePrompts';
import { isRecharged } from '../../state/RechargeManager';
import { shouldShowHitPoints } from '../../display/displayLogic';
import { healthState } from '../../display/health';
import type { Creature, DisplayedCreature, LimitedUse, SpellSlots } from '../../domain/types';
import type { CreatureManagement } from '../app/creatureManagement';
import { AWAY, controllerEdits, type ControllerMode } from '../player/controllerMode';

/** A Player Session shows the creature list without the Dungeon Master's tools. */
export type CreatureListProps =
  | { playerSession: true; creatureManagement?: undefined }
  | { playerSession?: false; creatureManagement: CreatureManagement };

type Props = {
  creature: DisplayedCreature;
  selectedCreatures: boolean;
  first: boolean;
  active: boolean;
  round: number;
  secondsElapsed: number;
  focused: boolean;
  /** The card last clicked or reached by keyboard: it shows its toolbar. */
  current?: boolean;
  tie?: TiePosition | null;
  onInitiativeEntered?: () => void;
  /** Across the top of the card: a Controller's Yours ribbon. */
  ribbon?: ReactNode;
  /** In a Player Session, a Creature the Player Controls: its toolbar sends intents. */
  controller?: ControllerMode;
  /** Changes when the turn moves: the round and the Active Creature. */
  turn?: string;
  /** Its spent Recharges asking for a roll this turn. */
  recharges?: LimitedUse[];
  /** Whose turn it is, while this Creature has a Legendary Action cue. */
  legendaryCueTurnOf?: string;
} & CreatureListProps;

function getCreatureAriaLabel(name: string, active: boolean, expanded: boolean) {
  if (active) return `active creature ${name}`;
  return expanded ? `${name} expanded` : name;
}

function getColumnClasses(showExpanded: boolean, multiColumn: boolean) {
  const baseClass = 'creature--columns';
  if (!showExpanded) return `${baseClass}__normal`;
  return `${baseClass} ${baseClass}__${multiColumn ? 'wide' : 'normal'}`;
}

const hasSpellSlots = (slots: SpellSlots | null | undefined) =>
  Object.values(slots ?? {}).some((count) => count > 0);

const isMultiColumn = (creature: DisplayedCreature) =>
  creature.conditions.length > 0 ||
  creature.notes.length > 0 ||
  hasSpellSlots(creature.totalSpellSlots) ||
  hasSpellSlots(creature.usedSpellSlots) ||
  // Only Limited Uses have pips on the card.
  (creature.spellsAndAbilities ?? []).some(({ usedAs }) => usedAs === 'limitedUse');

/** What the card says of a Recharge it was asked to roll: null is Not now. */
function rechargeText({ name, limit }: LimitedUse, roll: number | null, byController: boolean) {
  if (roll === null) return `${name} stays spent until its next turn`;
  // The Dungeon Master settles it, and may have already: the card's pips show how.
  if (byController) return `Rolled ${roll} for ${name}: sent to the Dungeon Master`;
  return `Rolled ${roll}: ${name} ${isRecharged(limit, roll) ? 'recharged' : 'is still spent'}`;
}

/** One Creature's card: the Dungeon Master's, or a Controller's own in a Player Session. */
function CreatureWrapper({
  creature,
  selectedCreatures,
  first,
  active,
  creatureManagement,
  playerSession,
  round,
  secondsElapsed,
  focused,
  current,
  tie,
  onInitiativeEntered,
  ribbon,
  controller,
  turn,
  recharges,
  legendaryCueTurnOf,
}: Props) {
  const { id, name, healthPoints, maxHealthPoints, conditions } = creature;
  const [expanded, setExpanded] = useState(false);
  // What was last spent or removed from the spell rows, until the turn moves.
  const [spellLine, setSpellLine] = useSpellLine(turn);
  const [spellsOpen, setSpellsOpen] = useState(false);
  const spellsButton = useRef<HTMLElement>(null);

  const away = controller?.away ? AWAY : false;
  // The dialog closes when the Dungeon Master goes away from a Controller's card.
  if (away && spellsOpen) setSpellsOpen(false);

  const showExpanded = active || expanded;
  const multiColumn = isMultiColumn(creature);
  const modifiers = [
    active && 'creature-wrapper__active',
    current && 'creature-wrapper__current',
    selectedCreatures && 'creature-wrapper__selected-creatures',
    first && 'creature-wrapper__first',
    away && 'creature-wrapper__away',
  ].filter(Boolean);

  // A Controller sees their own Creature's numbers.
  const showHitPoints = shouldShowHitPoints(
    healthPoints,
    creature.hitPointsShownToPlayers || !!controller,
    !!playerSession,
  );
  const health = healthState({
    alive: creature.alive,
    hp: healthPoints,
    maxHp: maxHealthPoints,
    showHitPoints,
    conditions,
  });

  // The Dungeon Master's edits, or a Controller's on their own Creature, which send.
  const sending = playerSession ? controller : undefined;
  const edits = creatureManagement ?? (sending && controllerEdits(sending));

  return (
    <section
      className={['creature-wrapper', ...modifiers].join(' ')}
      aria-label={getCreatureAriaLabel(name, active, expanded)}
      data-creature-id={id}
      data-health={health}
    >
      {ribbon}
      <CardHeader
        creature={creature}
        active={active}
        expanded={expanded}
        expandHandler={() => setExpanded((was) => !was)}
        focused={focused}
        multiColumn={multiColumn}
        creatureManagement={creatureManagement}
        round={round}
        tie={tie}
        onInitiativeEntered={onInitiativeEntered}
        controller={sending}
      />
      <RechargePrompts
        recharges={recharges ?? []}
        disabled={away || undefined}
        onAnswer={
          edits &&
          ((recharge, roll) => {
            edits.answerRecharge(id, recharge.id, roll);
            // The prompt goes: what it said takes the focus.
            setSpellLine({ text: rechargeText(recharge, roll, !!controller), focus: true });
          })
        }
      />
      {showHitPoints && healthPoints !== null && healthPoints !== undefined && (
        <HitPointsBar
          hp={healthPoints}
          maxHp={maxHealthPoints}
          tempHp={creature.temporaryHealthPoints}
        />
      )}
      <div className="card-row">
        <ConditionChips
          name={name}
          conditions={conditions}
          onRemove={edits && ((condition) => edits.removeNoteFromCreature(id, condition, true))}
          disabled={away || undefined}
        />
      </div>
      <SpellRows
        creature={creature}
        edits={edits}
        // Legendary Actions and Resistance are the Dungeon Master's alone.
        showLegendary={!playerSession}
        cue={
          legendaryCueTurnOf && creatureManagement
            ? {
                turnOf: legendaryCueTurnOf,
                onSkip: () => creatureManagement.skipLegendaryCue(id),
              }
            : undefined
        }
        disabled={away}
        active={active}
        onLine={setSpellLine}
      />
      <div className={getColumnClasses(showExpanded, multiColumn)}>
        {showExpanded ? (
          <ExpandedCreature creature={creature} round={round} secondsElapsed={secondsElapsed} />
        ) : (
          <CollapsedCreature creature={creature} />
        )}
      </div>
      {edits && (
        <CreatureToolbar
          // Whoever can edit a Creature was sent the whole of it.
          creature={creature as Creature}
          creatureManagement={edits}
          active={active}
          controller={sending}
          onOpenSpells={(button) => {
            spellsButton.current = button;
            setSpellsOpen(true);
          }}
          spellsOpen={spellsOpen}
        />
      )}
      {spellsOpen && edits && !away && (
        <SpellsDialog
          creature={creature}
          edits={edits}
          showLegendary={!playerSession}
          anchorRef={spellsButton}
          onClose={() => setSpellsOpen(false)}
          onLine={setSpellLine}
        />
      )}
      {spellLine && (
        <SpellLine line={spellLine} disabled={away} onUndone={() => setSpellLine(null)} />
      )}
    </section>
  );
}

const sameContent = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * Whether a card would look the same. An update can replace every Creature
 * with an equal copy, so what they hold is compared, not which object they
 * are. Left out: the functions, which all act on the latest Battle; the
 * seconds elapsed, which follow the round; and the ribbon, which shows the
 * Creature and the Controller's marks.
 */
const sameCard = (prev: Props, next: Props) =>
  sameContent(prev.creature, next.creature) &&
  sameContent(prev.recharges ?? [], next.recharges ?? []) &&
  prev.active === next.active &&
  prev.focused === next.focused &&
  prev.current === next.current &&
  prev.first === next.first &&
  prev.selectedCreatures === next.selectedCreatures &&
  prev.round === next.round &&
  prev.turn === next.turn &&
  prev.legendaryCueTurnOf === next.legendaryCueTurnOf &&
  // A Controller's away or pending marks, on the ribbon and the toolbar.
  prev.controller === next.controller &&
  prev.tie?.first === next.tie?.first &&
  prev.tie?.last === next.tie?.last &&
  !prev.tie === !next.tie;

export default memo(CreatureWrapper, sameCard);
