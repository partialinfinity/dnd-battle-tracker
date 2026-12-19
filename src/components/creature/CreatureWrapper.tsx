import { Component, createRef, type ReactNode } from 'react';
import CollapsedCreature from './CollapsedCreature';
import ExpandedCreature from './ExpandedCreature';
import CreatureToolbar from './toolbar/CreatureToolbar';
import CardHeader from './card/CardHeader';
import SpellRows, { type SpellLine } from './card/spells/SpellRows';
import type { TiePosition } from './card/TieControls';
import HitPointsBar from './card/HitPointsBar';
import ConditionChips from './card/ConditionChips';
import { shouldShowHitPoints } from '../../display/displayLogic';
import { healthState } from '../../display/health';
import type {
  Creature,
  DisplayedCondition,
  DisplayedCreature,
  Note,
  SpellOrAbility,
  SpellSlots,
} from '../../domain/types';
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
} & CreatureListProps;

type State = {
  expanded: boolean;
  /** What was last spent or removed from the spell rows, until the turn moves. */
  spellLine: SpellLine | null;
};

function getCreatureAriaLabel(creature: DisplayedCreature, active: boolean, expanded: boolean) {
  const { name } = creature;
  let label = name;
  if (active) {
    label = `active creature ${label}`;
  }

  if (expanded && !active) {
    label = `${label} expanded`;
  }

  return label;
}

function getColumnClasses(showExpanded: boolean, multiColumn: boolean) {
  const baseClass = 'creature--columns';
  if (!showExpanded) {
    return `${baseClass}__normal`;
  }

  return multiColumn ? `${baseClass} ${baseClass}__wide` : `${baseClass} ${baseClass}__normal`;
}

function hasSpellSlots(slots: SpellSlots | null | undefined) {
  return Object.values(slots || {}).findIndex((_) => _ > 0) > -1;
}

// Only Limited Uses have pips on the card.
function hasLimitedUses(entries: SpellOrAbility[] | undefined) {
  return (entries ?? []).some(({ usedAs }) => usedAs === 'limitedUse');
}

function isMultiColumn(
  conditions: DisplayedCondition[],
  notes: Note[],
  totalSpellSlots: SpellSlots | null | undefined,
  usedSpellSlots: SpellSlots | null | undefined,
  spellsAndAbilities: SpellOrAbility[] | undefined,
) {
  return (
    conditions.length > 0 ||
    notes.length > 0 ||
    hasSpellSlots(totalSpellSlots) ||
    hasSpellSlots(usedSpellSlots) ||
    hasLimitedUses(spellsAndAbilities)
  );
}

class CreatureWrapper extends Component<Props, State> {
  constructor(props: Props) {
    super(props);

    this.state = {
      expanded: false,
      spellLine: null,
    };

    this.expandCreatureHandler = this.expandCreatureHandler.bind(this);
    this.setSpellLine = this.setSpellLine.bind(this);
  }

  /*
   * Prevent Creature rerendering when it has not been updated.
   * Otherwise we would always scroll to the active creature when another creature
   * is updated.
   */
  shouldComponentUpdate(nextProps: Props, nextState: State) {
    const { creature, active, focused, round, current, tie, controller, turn } = this.props;

    const { expanded, spellLine } = this.state;

    const shouldUpdate =
      JSON.stringify(nextProps.creature) !== JSON.stringify(creature) ||
      nextProps.active !== active ||
      nextProps.focused !== focused ||
      nextProps.current !== current ||
      nextState.expanded !== expanded ||
      nextState.spellLine !== spellLine ||
      nextProps.turn !== turn ||
      nextProps.round !== round ||
      // A Controller's away or pending marks, on the ribbon and the toolbar.
      nextProps.controller !== controller ||
      nextProps.tie?.first !== tie?.first ||
      nextProps.tie?.last !== tie?.last ||
      !nextProps.tie !== !tie;

    return shouldUpdate;
  }

  undoRef = createRef<HTMLButtonElement>();

  componentDidUpdate(prevProps: Props, prevState: State) {
    const { spellLine } = this.state;
    // After a removal, what had focus is gone: Undo takes it.
    if (spellLine?.focus && spellLine !== prevState.spellLine) this.undoRef.current?.focus();
    // The Undo line goes when the turn moves.
    if (prevProps.turn !== this.props.turn && this.state.spellLine) {
      this.setState({ spellLine: null });
    }
  }

  setSpellLine(spellLine: SpellLine | null) {
    this.setState({ spellLine });
  }

  expandCreatureHandler() {
    this.setState((prevState) => ({ ...prevState, expanded: !prevState.expanded }));
  }

  render() {
    const {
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
    } = this.props;

    const {
      id,
      hitPointsShownToPlayers,
      healthPoints,
      maxHealthPoints,
      temporaryHealthPoints,
      notes,
      conditions,
      alive,
      totalSpellSlots,
      usedSpellSlots,
      spellsAndAbilities,
    } = creature;

    const { expanded, spellLine } = this.state;

    const showExpanded = active || expanded;
    const modifiers = [
      active && 'creature-wrapper__active',
      current && 'creature-wrapper__current',
      selectedCreatures && 'creature-wrapper__selected-creatures',
      first && 'creature-wrapper__first',
      controller?.away && 'creature-wrapper__away',
    ].filter(Boolean);
    const classes = ['creature-wrapper', ...modifiers].join(' ');
    const creatureAriaLabel = getCreatureAriaLabel(creature, active, expanded);

    // A Controller sees their own Creature's numbers.
    const showHitPoints = shouldShowHitPoints(
      healthPoints,
      hitPointsShownToPlayers || !!controller,
      !!playerSession,
    );
    const health = healthState({
      alive,
      hp: healthPoints,
      maxHp: maxHealthPoints,
      showHitPoints,
      conditions,
    });

    const multiColumn = isMultiColumn(
      conditions,
      notes,
      totalSpellSlots,
      usedSpellSlots,
      spellsAndAbilities,
    );
    // A Controller's own Creature, as their part carries it: its edits send.
    const edits = playerSession && controller ? controllerEdits(controller) : null;
    // The card's chips change the Creature, on a Controller's card by sending.
    const chipEdits = creatureManagement ?? edits ?? undefined;

    return (
      <section
        className={classes}
        aria-label={creatureAriaLabel}
        data-creature-id={id}
        data-health={health}
      >
        {ribbon}
        <CardHeader
          creature={creature}
          active={active}
          expanded={expanded}
          expandHandler={this.expandCreatureHandler}
          focused={focused}
          multiColumn={multiColumn}
          creatureManagement={creatureManagement}
          round={round}
          tie={tie}
          onInitiativeEntered={onInitiativeEntered}
          controller={edits ? controller : undefined}
        />
        {showHitPoints && healthPoints !== null && healthPoints !== undefined && (
          <HitPointsBar hp={healthPoints} maxHp={maxHealthPoints} tempHp={temporaryHealthPoints} />
        )}
        <div className="card-row">
          <ConditionChips
            name={creature.name}
            conditions={conditions}
            onRemove={
              chipEdits && ((condition) => chipEdits.removeNoteFromCreature(id, condition, true))
            }
            disabled={controller?.away && AWAY}
          />
        </div>
        <SpellRows
          creature={creature}
          edits={chipEdits}
          disabled={controller?.away && AWAY}
          onLine={this.setSpellLine}
        />
        <div className={getColumnClasses(showExpanded, multiColumn)}>
          {showExpanded ? (
            <ExpandedCreature creature={creature} round={round} secondsElapsed={secondsElapsed} />
          ) : (
            <CollapsedCreature creature={creature} />
          )}
        </div>
        {!playerSession && (
          <CreatureToolbar
            // The Dungeon Master's creature list shows their own Creatures.
            creature={creature as Creature}
            creatureManagement={creatureManagement}
            active={active}
          />
        )}
        {edits && controller && (
          <CreatureToolbar
            creature={creature as Creature}
            creatureManagement={edits}
            active={active}
            controller={controller}
          />
        )}
        {spellLine && (
          <p className="spell-line" role="status" aria-label="Last spell change">
            <span>{spellLine.text}</span>
            <button
              ref={this.undoRef}
              type="button"
              className="spell-line--undo"
              aria-disabled={controller?.away ? 'true' : undefined}
              title={(controller?.away && AWAY) || undefined}
              onClick={() => {
                if (controller?.away) return;
                spellLine.undo();
                this.setSpellLine(null);
              }}
            >
              Undo
            </button>
          </p>
        )}
      </section>
    );
  }
}

export default CreatureWrapper;
