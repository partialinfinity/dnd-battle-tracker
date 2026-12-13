import { useRef, type ReactNode } from 'react';
import Timer from './Timer';
import { ArrowRight, Swords, X } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';
import BattleMenu from './battle-toolbar/BattleMenu';
import { START_BUTTON_ID } from './initiativeFocus';

type BattleToolbarProps = {
  initiative: string;
  round: number;
  secondsElapsed: number;
  creatureCount: number;
  rulesSearchOpen: boolean;
  toggleRulesSearch: () => void;
  onScrollActiveInitiative: () => void;
} & (
  | {
      playerSession: true;
      nextInitiative?: undefined;
      missingInitiative?: undefined;
      shareControl?: undefined;
      selectedCreatureCount?: undefined;
      unselectAll?: undefined;
    }
  | {
      playerSession?: false;
      nextInitiative: () => void;
      /** How many Creatures still have no initiative. */
      missingInitiative?: number;
      /** The Share button, where the app shares at all. */
      shareControl?: ReactNode;
      selectedCreatureCount: number;
      unselectAll: () => void;
    }
);

function BattleToolbar({
  initiative,
  round,
  secondsElapsed,
  creatureCount,
  nextInitiative,
  missingInitiative,
  playerSession,
  shareControl,
  rulesSearchOpen,
  toggleRulesSearch,
  onScrollActiveInitiative,
  selectedCreatureCount,
  unselectAll,
}: BattleToolbarProps) {
  const nextButton = useRef<HTMLButtonElement>(null);
  const selectedCreatures = (selectedCreatureCount ?? 0) > 0;
  const round0 = round === 0;
  const currentTurnLabel = round0 ? '...' : initiative;
  const buttonClass = 'battle-toolbar--button';
  const creaturesAdded = creatureCount > 0;
  const buttonClasses = creaturesAdded ? buttonClass : `${buttonClass} button__disabled`;
  const missing = round0 ? (missingInitiative ?? 0) : 0;
  const nextButtonTitle =
    missing > 0 ? `Start (${missing} missing)` : round0 ? 'Start battle' : 'Next turn';
  // A phone has room for one short word.
  const nextButtonShort = missing > 0 ? `Start (${missing})` : round0 ? 'Start' : 'Next';
  const nextButtonIcon = round0 ? <Swords {...iconProps} /> : <ArrowRight {...iconProps} />;
  const currentTurnDefaultClasses = 'battle-toolbar--stat-value battle-toolbar--stat-value__button';
  const currentTurnClasses = round0
    ? `${currentTurnDefaultClasses} battle-toolbar--stat-value__button-disabled`
    : `${currentTurnDefaultClasses} battle-toolbar--stat-value__button-enabled`;

  const nextOnClick = () => {
    if (creaturesAdded) nextInitiative?.();
  };

  const turnOnClick = () => {
    if (!round0) onScrollActiveInitiative();
  };

  return (
    <header className="battle-toolbar">
      <BattleMenu
        playerSession={playerSession}
        rulesSearchOpen={rulesSearchOpen}
        toggleRulesSearch={toggleRulesSearch}
      />
      {!selectedCreatures && (
        <section aria-label="round" className="battle-toolbar--stat">
          Round:
          <div className="battle-toolbar--stat-value">{round}</div>
        </section>
      )}
      {!selectedCreatures && (
        <section aria-label="turn" className="battle-toolbar--stat">
          Turn:
          <button
            type="button"
            onClick={turnOnClick}
            className={currentTurnClasses}
            title="Current Turn"
            aria-label={currentTurnLabel}
            aria-disabled={round0}
          >
            {currentTurnLabel}
          </button>
        </section>
      )}
      {!selectedCreatures && (
        <section
          aria-label="creatures"
          className="battle-toolbar--stat battle-toolbar--stat__extra2"
        >
          Creatures:
          <div className="battle-toolbar--stat-value">{creatureCount}</div>
        </section>
      )}
      {!selectedCreatures && (
        <section
          aria-label="time elapsed"
          className="battle-toolbar--stat battle-toolbar--stat__extra2"
        >
          Time Elapsed:
          <Timer startTime={secondsElapsed} className="battle-toolbar--stat-value" />
        </section>
      )}
      {selectedCreatures && (
        <section
          aria-label="selected creatures"
          className="battle-toolbar--stat battle-toolbar--stat__wide"
        >
          Selected Creatures:
          <div className="battle-toolbar--stat-value">{selectedCreatureCount}</div>
        </section>
      )}
      {!selectedCreatures && shareControl}
      {!playerSession && !selectedCreatures && (
        <button
          title={nextButtonTitle}
          aria-label={nextButtonTitle}
          className={`${buttonClasses} battle-toolbar--button__primary`}
          onClick={nextOnClick}
          ref={nextButton}
          id={START_BUTTON_ID}
          aria-disabled={!creaturesAdded}
          type="button"
        >
          {nextButtonIcon}
          <span className="battle-toolbar--button-text">{nextButtonTitle}</span>
          <span className="battle-toolbar--button-text__short" aria-hidden="true">
            {nextButtonShort}
          </span>
        </button>
      )}
      {selectedCreatures && (
        <button
          title="Unselect all"
          aria-label="Unselect all"
          className={buttonClasses}
          onClick={unselectAll}
          type="button"
        >
          <X {...iconProps} />
        </button>
      )}
    </header>
  );
}

export default BattleToolbar;
