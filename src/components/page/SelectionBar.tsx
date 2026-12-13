import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  Activity,
  Ellipsis,
  Eye,
  EyeOff,
  HeartCrack,
  HeartPulse,
  Lock,
  LockOpen,
  Trash,
  X,
} from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';
import HitPointsField from '../creature/toolbar/HitPointsField';
import AlertDialog from '../widgets/AlertDialog';
import conditionsData from '../../domain/conditions';
import { conditionOnSelection, selectionSummary } from '../../state/SelectionManager';
import type { Creature } from '../../domain/types';

/** How long the bar takes to close, in step with selection-bar.css. */
const CLOSE_MS = 150;

export type SelectionManagement = {
  damage: (amount: number) => void;
  heal: (amount: number) => void;
  toggleCondition: (condition: string) => void;
  setDown: (down: boolean) => void;
  setLocked: (locked: boolean) => void;
  setHidden: (hidden: boolean) => void;
  remove: () => void;
  unselectAll: () => void;
};

const ACTIONS_ID = 'selection-bar-actions';
const CONDITIONS_ID = 'selection-bar-conditions';

/**
 * Under the battle toolbar while anything is selected: N selected · the HP
 * field · Conditions · Down · Lock · Hide · Remove · ×. Each acts on every
 * selected Creature, and its label flips when all of them agree.
 */
export default function SelectionBar({
  creatures,
  selection,
}: {
  creatures: Creature[];
  selection: SelectionManagement;
}) {
  const summary = selectionSummary(creatures);
  const open = summary.count > 0;

  // While it closes, the bar keeps showing the last selection.
  const [shown, setShown] = useState(open ? summary : null);
  if (open && JSON.stringify(shown) !== JSON.stringify(summary)) setShown(summary);
  useEffect(() => {
    if (open || !shown) return undefined;
    const timeout = setTimeout(() => setShown(null), CLOSE_MS);
    return () => clearTimeout(timeout);
  }, [open, shown]);

  const [conditionsOpen, setConditionsOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const removeRef = useRef<HTMLButtonElement>(null);
  const conditionsRef = useRef<HTMLButtonElement>(null);

  // A new selection starts with the menus closed.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    setConditionsOpen(false);
    setActionsOpen(false);
  }

  const bar = shown;
  const withHitPoints = creatures.filter(
    ({ selected, healthPoints }) => selected && healthPoints !== null && healthPoints !== undefined,
  );
  const allLocked = !!bar && bar.locked === bar.count;

  // An action in the ⋯ menu (on a phone) closes it.
  const act = (action: () => void) => {
    action();
    setActionsOpen(false);
  };

  const closeMenusOnEscape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || (!conditionsOpen && !actionsOpen)) return;
    e.stopPropagation();
    if (conditionsOpen) conditionsRef.current?.focus();
    setConditionsOpen(false);
    setActionsOpen(false);
  };

  return (
    <div
      className="selection-bar-wrapper"
      data-open={open}
      inert={!open}
      aria-hidden={!open || undefined}
    >
      <div className="selection-bar-clip">
        {bar && (
          <div
            className="selection-bar"
            role="toolbar"
            aria-label="Selected Creatures"
            onKeyDown={closeMenusOnEscape}
          >
            <p className="selection-bar--count">
              <strong>{bar.count}</strong> selected
            </p>
            <HitPointsField
              name="selected Creatures"
              refuse={() =>
                withHitPoints.length === 0 ? 'None of the selected Creatures have HP' : null
              }
              apply={(change, amount) => {
                if (change === 'damage') selection.damage(amount);
                else selection.heal(amount);
                return true;
              }}
            />
            <div className="selection-bar--menu">
              <button
                type="button"
                ref={conditionsRef}
                className="selection-bar--button selection-bar--conditions"
                aria-label="Conditions"
                aria-haspopup="true"
                aria-expanded={conditionsOpen}
                aria-controls={CONDITIONS_ID}
                title="Conditions"
                onClick={() => {
                  setConditionsOpen((wasOpen) => !wasOpen);
                  setActionsOpen(false);
                }}
              >
                <Activity {...iconProps} />
                <span className="selection-bar--label">Conditions</span>
              </button>
              <div
                id={CONDITIONS_ID}
                className="selection-bar--popover"
                role="group"
                aria-label="Conditions on the selection"
                hidden={!conditionsOpen}
              >
                <ul className="conditions">
                  {Object.values(conditionsData).map(({ text, id }) => {
                    const on = conditionOnSelection(creatures, text);
                    const checked = { all: 'true', some: 'mixed', none: 'false' } as const;
                    return (
                      <li className="condition" key={id}>
                        <div
                          role="checkbox"
                          aria-checked={checked[on]}
                          tabIndex={0}
                          onClick={() => selection.toggleCondition(text)}
                          onKeyDown={(e) => {
                            if (e.key !== ' ' && e.key !== 'Enter') return;
                            e.preventDefault();
                            selection.toggleCondition(text);
                          }}
                        >
                          {text}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
            <div className="selection-bar--menu selection-bar--fold">
              <button
                type="button"
                className="selection-bar--button selection-bar--more"
                aria-label="More for the selection"
                title="More"
                aria-haspopup="true"
                aria-expanded={actionsOpen}
                aria-controls={ACTIONS_ID}
                onClick={() => {
                  setActionsOpen((wasOpen) => !wasOpen);
                  setConditionsOpen(false);
                }}
              >
                <Ellipsis {...iconProps} />
              </button>
              <div id={ACTIONS_ID} className="selection-bar--actions" data-open={actionsOpen}>
                <button
                  type="button"
                  className="selection-bar--button"
                  onClick={() => act(() => selection.setDown(!bar.allDown))}
                >
                  {bar.allDown ? <HeartPulse {...iconProps} /> : <HeartCrack {...iconProps} />}
                  {bar.allDown ? 'Stabilize' : 'Down'}
                </button>
                <button
                  type="button"
                  className="selection-bar--button"
                  onClick={() => act(() => selection.setLocked(!bar.allLocked))}
                >
                  {bar.allLocked ? <LockOpen {...iconProps} /> : <Lock {...iconProps} />}
                  {bar.allLocked ? 'Unlock' : 'Lock'}
                </button>
                <button
                  type="button"
                  className="selection-bar--button"
                  onClick={() => act(() => selection.setHidden(!bar.allHidden))}
                >
                  {bar.allHidden ? <Eye {...iconProps} /> : <EyeOff {...iconProps} />}
                  {bar.allHidden ? 'Show to Players' : 'Hide from Players'}
                </button>
                <button
                  type="button"
                  ref={removeRef}
                  className="selection-bar--button selection-bar--remove"
                  aria-disabled={allLocked}
                  title={allLocked ? "Locked Creatures can't be removed" : undefined}
                  onClick={() => {
                    if (!allLocked) act(() => setRemoving(true));
                  }}
                >
                  <Trash {...iconProps} />
                  Remove{bar.locked > 0 && ' '}
                  {bar.locked > 0 && (
                    <span className="selection-bar--remove-note">({bar.locked} locked stay)</span>
                  )}
                </button>
              </div>
            </div>
            <button
              type="button"
              className="selection-bar--button selection-bar--clear"
              aria-label="Unselect all"
              title="Clear the selection"
              onClick={selection.unselectAll}
            >
              <X {...iconProps} />
            </button>
          </div>
        )}
      </div>
      <AlertDialog
        show={removing && open}
        message={
          bar && bar.locked > 0
            ? `Remove the ${bar.count - bar.locked} unlocked selected Creatures? ${bar.locked} locked stay.`
            : `Remove the ${bar?.count ?? 0} selected Creatures?`
        }
        onYes={() => {
          setRemoving(false);
          selection.remove();
        }}
        onNo={() => {
          setRemoving(false);
          removeRef.current?.focus();
        }}
      />
    </div>
  );
}
