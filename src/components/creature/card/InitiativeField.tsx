import { useRef, useState, type KeyboardEvent } from 'react';
import { readNumberEntry } from '../../../display/numberEntry';
import { initiativePlaceholder } from '../../../state/InitiativeEntry';
import { initiativeFieldId } from '../../page/initiativeFocus';

/**
 * In round 0 the card's Init chip is a field. Enter or Tab commits a number
 * or dice, and `onEntered` then sends focus on to the next one missing.
 */
export default function InitiativeField({
  id,
  name,
  initiative,
  modifier,
  disabled,
  onCommit,
  onEntered,
}: {
  id: number;
  name: string;
  initiative: number | null | undefined;
  modifier: number | null | undefined;
  /** Why the field can't change: the Creature is selected. */
  disabled?: string;
  onCommit: (initiative: number) => void;
  onEntered: () => void;
}) {
  const shown = initiative === null || initiative === undefined ? '' : String(initiative);
  const [text, setText] = useState(shown);
  const [invalid, setInvalid] = useState(false);
  // Enter and Tab commit before focus leaves: blur must not commit again.
  const committed = useRef(false);

  // A new value from outside (Roll the rest, a re-sort) replaces what's typed.
  const [lastShown, setLastShown] = useState(shown);
  if (lastShown !== shown) {
    setLastShown(shown);
    setText(shown);
  }

  const missing = shown === '';
  const fieldId = initiativeFieldId(id);
  const badgeId = `${fieldId}-missing`;

  const commit = () => {
    const trimmed = text.trim();
    if (trimmed === '' || trimmed === shown) {
      setInvalid(false);
      return trimmed !== '';
    }
    const value = readNumberEntry(trimmed);
    if (value === null) {
      setInvalid(true);
      return false;
    }
    setInvalid(false);
    setText(String(value));
    onCommit(value);
    return true;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      // Puts back what was there; the card's toolbar menus stay as they are.
      e.stopPropagation();
      setText(shown);
      setInvalid(false);
      return;
    }
    const tab = e.key === 'Tab' && !e.shiftKey;
    if (e.key !== 'Enter' && !tab) return;
    // An empty field leaves Tab to move focus as usual.
    if (tab && text.trim() === '') return;
    e.preventDefault();
    if (!commit()) return;
    committed.current = true;
    onEntered();
  };

  return (
    <span className={`initiative-field${missing ? ' initiative-field__missing' : ''}`}>
      <label className="initiative-field--label" htmlFor={fieldId}>
        Init
      </label>
      <input
        id={fieldId}
        className="initiative-field--input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={`Initiative for ${name}`}
        aria-describedby={missing ? badgeId : undefined}
        aria-invalid={invalid || undefined}
        placeholder={initiativePlaceholder(modifier)}
        value={text}
        readOnly={!!disabled}
        title={disabled ?? 'A number or dice, like 1d20+2'}
        onChange={(e) => {
          committed.current = false;
          setText(e.target.value);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (committed.current) committed.current = false;
          else commit();
        }}
      />
      {missing && (
        <span className="initiative-field--badge" id={badgeId}>
          Initiative?
        </span>
      )}
    </span>
  );
}
