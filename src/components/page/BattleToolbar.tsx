import { useRef, type ReactNode } from 'react';
import Timer from './Timer';
import { ArrowRight, ChevronLeft, Swords } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';
import BattleMenu from './battle-toolbar/BattleMenu';
import { START_BUTTON_ID } from './initiativeFocus';
import { hotkeys } from '../../hotkeys/hotkeys';
import { hotkeyHint } from '../../hotkeys/keyCaps';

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
      previousInitiative?: undefined;
      missingInitiative?: undefined;
      shareControl?: undefined;
      legendaryCueNames?: undefined;
    }
  | {
      playerSession?: false;
      nextInitiative: () => void;
      /** Steps back to the previous Creature's turn. */
      previousInitiative?: () => void;
      /** How many Creatures still have no initiative. */
      missingInitiative?: number;
      /** The Share button, where the app shares at all. */
      shareControl?: ReactNode;
      /** The Creatures with a Legendary Action cue, in initiative order. */
      legendaryCueNames?: string[];
    }
);

function BattleToolbar({
  initiative,
  round,
  secondsElapsed,
  creatureCount,
  nextInitiative,
  previousInitiative,
  missingInitiative,
  playerSession,
  shareControl,
  legendaryCueNames = [],
  rulesSearchOpen,
  toggleRulesSearch,
  onScrollActiveInitiative,
}: BattleToolbarProps) {
  const nextButton = useRef<HTMLButtonElement>(null);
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

  const previousOnClick = () => {
    if (!round0) previousInitiative?.();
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
      <section aria-label="round" className="battle-toolbar--stat">
        Round:
        <div className="battle-toolbar--stat-value">{round}</div>
      </section>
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
      <section aria-label="creatures" className="battle-toolbar--stat battle-toolbar--stat__extra2">
        Creatures:
        <div className="battle-toolbar--stat-value">{creatureCount}</div>
      </section>
      <section
        aria-label="time elapsed"
        className="battle-toolbar--stat battle-toolbar--stat__extra2"
      >
        Time Elapsed:
        <Timer startTime={secondsElapsed} className="battle-toolbar--stat-value" />
      </section>
      {shareControl}
      {!playerSession && (
        <div className="battle-toolbar--turn-controls">
          {previousInitiative && (
            <button
              {...hotkeyHint('Previous turn', hotkeys.previousInitiative)}
              aria-label="Previous turn"
              className={`battle-toolbar--button battle-toolbar--button__previous${round0 ? ' button__disabled' : ''}`}
              onClick={previousOnClick}
              aria-disabled={round0}
              type="button"
            >
              <ChevronLeft {...iconProps} />
            </button>
          )}
          <button
            {...hotkeyHint(nextButtonTitle, hotkeys.nextInitiative)}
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
          {/* A reminder only: it never stops the turn moving on. Not a live
              region: Skip and Next turn already announce themselves. */}
          {legendaryCueNames.length > 0 && (
            <p className="battle-toolbar--can-act">Can act: {legendaryCueNames.join(', ')}</p>
          )}
        </div>
      )}
    </header>
  );
}

export default BattleToolbar;
