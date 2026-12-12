import { Component } from 'react';
import CollapsedCreature from './CollapsedCreature';
import ExpandedCreature from './ExpandedCreature';
import CreatureToolbar from './toolbar/CreatureToolbar';
import HealthPoints from './HealthPoints';
import CreatureHeader from './CreatureHeader';
import { getHitPointsBar, shouldShowHitPoints } from '../../display/displayLogic';
import type {
  Creature,
  DisplayedCondition,
  DisplayedCreature,
  Note,
  Spells,
  SpellSlots,
} from '../../domain/types';
import type { CreatureManagement } from '../app/creatureManagement';
import { healthState } from '../../prototype-active/PrototypeActive';

/** A Player Session shows the creature list without the Dungeon Master's tools. */
export type CreatureListProps =
  | { playerSession: true; creatureManagement?: undefined }
  | { playerSession?: false; creatureManagement: CreatureManagement };

type Props = {
  creature: DisplayedCreature;
  selectedCreatures: boolean;
  first: boolean;
  active: boolean;
  hasError: boolean;
  round: number;
  secondsElapsed: number;
  focused: boolean;
} & CreatureListProps;

type State = { expanded: boolean };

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

function hasSpells(spells: Spells | undefined) {
  return (
    Object.values(spells || {}).findIndex(
      ({ used, total }) => (used as number) > 0 || (total as number) > 0,
    ) > -1
  );
}

function isMultiColumn(
  conditions: DisplayedCondition[],
  notes: Note[],
  totalSpellSlots: SpellSlots | null | undefined,
  usedSpellSlots: SpellSlots | null | undefined,
  spells: Spells | undefined,
) {
  return (
    conditions.length > 0 ||
    notes.length > 0 ||
    hasSpellSlots(totalSpellSlots) ||
    hasSpellSlots(usedSpellSlots) ||
    hasSpells(spells)
  );
}

class CreatureWrapper extends Component<Props, State> {
  constructor(props: Props) {
    super(props);

    this.state = {
      expanded: false,
    };

    this.expandCreatureHandler = this.expandCreatureHandler.bind(this);
  }

  /*
   * Prevent Creature rerendering when it has not been updated.
   * Otherwise we would always scroll to the active creature when another creature
   * is updated.
   */
  shouldComponentUpdate(nextProps: Props, nextState: State) {
    const { creature, active, focused, hasError, round } = this.props;

    const { expanded } = this.state;

    const shouldUpdate =
      JSON.stringify(nextProps.creature) !== JSON.stringify(creature) ||
      nextProps.active !== active ||
      nextProps.focused !== focused ||
      nextProps.hasError !== hasError ||
      nextState.expanded !== expanded ||
      nextProps.round !== round;

    return shouldUpdate;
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
      hasError,
      creatureManagement,
      playerSession,
      round,
      secondsElapsed,
      focused,
    } = this.props;

    const {
      id,
      hitPointsShared,
      healthPoints: creatureHealthPoints,
      maxHealthPoints,
      temporaryHealthPoints,
      notes,
      conditions: creatureConditions,
      alive,
      totalSpellSlots,
      usedSpellSlots,
      spells,
    } = creature;

    const { expanded } = this.state;

    const showExpanded = active || expanded;
    const errorClassModifier = hasError ? 'creature-wrapper__error' : '';
    const activeClassModifier = active ? 'creature-wrapper__active' : '';
    const selectedCreaturesModifier = selectedCreatures
      ? 'creature-wrapper__selected-creatures'
      : '';
    const firstModifier = first ? 'creature-wrapper__first' : '';
    const classes = `creature-wrapper ${activeClassModifier} ${errorClassModifier} ${selectedCreaturesModifier} ${firstModifier}`;
    const creatureAriaLabel = getCreatureAriaLabel(creature, active, expanded);

    const healthPoints = (
      <HealthPoints
        short={!showExpanded}
        hp={creatureHealthPoints}
        maxHp={maxHealthPoints}
        tempHp={temporaryHealthPoints}
        className={showExpanded ? 'expanded-creature--stat' : ''}
        playerSession={playerSession}
      />
    );
    const showHitPoints = shouldShowHitPoints(
      creatureHealthPoints,
      hitPointsShared,
      !!playerSession,
    );

    const multiColumn = isMultiColumn(
      creatureConditions,
      notes,
      totalSpellSlots,
      usedSpellSlots,
      spells,
    );

    const [leftPercentage, rightPercentage] = getHitPointsBar(
      creatureHealthPoints,
      maxHealthPoints as number,
      alive,
      showHitPoints,
    );

    return (
      <>
        <section
          className={classes}
          aria-label={creatureAriaLabel}
          data-creature-id={id}
          // PROTOTYPE (active-creature): the card's health state, for its background.
          data-health={healthState(
            alive,
            creatureHealthPoints,
            maxHealthPoints,
            showHitPoints,
            creatureConditions,
          )}
          style={{
            // PROTOTYPE: theme tokens, falling back to the current colours.
            backgroundImage: `linear-gradient(to right, var(--hp-fill, #EBE1AD) ${leftPercentage}%, var(--hp-empty, lightgrey) ${rightPercentage}%)`,
          }}
        >
          <div className={getColumnClasses(showExpanded, multiColumn)}>
            <CreatureHeader
              creature={creature}
              active={active}
              expanded={expanded}
              expandHandler={this.expandCreatureHandler}
              focused={focused}
              multiColumn={multiColumn}
            />
            {showExpanded ? (
              <ExpandedCreature
                creature={creature}
                round={round}
                secondsElapsed={secondsElapsed}
                healthPoints={healthPoints}
                showHealth={showHitPoints}
              />
            ) : (
              <CollapsedCreature
                creature={creature}
                healthPoints={healthPoints}
                showHealth={showHitPoints}
              />
            )}
          </div>
        </section>
        {!playerSession && (
          <CreatureToolbar
            // The Dungeon Master's creature list shows their own Creatures.
            creature={creature as Creature}
            creatureManagement={creatureManagement}
            active={active}
          />
        )}
      </>
    );
  }
}

export default CreatureWrapper;
