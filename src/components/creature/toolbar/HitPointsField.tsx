import { useEffect, useState, type ReactNode } from 'react';
import { Heart, Minus, Plus } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import { readHitPointsEntry, hitPointsMessage } from '../../../display/hitPointsEntry';
import { hotkeys } from '../../../hotkeys/hotkeys';
import { hotkeyHint } from '../../../hotkeys/keyCaps';

/** How long the HP field's status line stays. */
export const HP_MESSAGE_FOR = 3000;

export type HitPointsChange = 'damage' | 'heal';
type Control = 'damage' | 'hp' | 'heal';

/**
 * − · amount or dice · +, with a status line. Enter damages, Shift+Enter
 * heals. On a creature's toolbar it changes that Creature; on the selection
 * bar, every selected one.
 */
export default function HitPointsField({
  name,
  disabled = false,
  controlProps = () => ({}),
  refuse,
  apply,
  sends = false,
  children,
}: {
  /** Who the field changes, for its labels: a Creature's name, or "selected Creatures". */
  name: string;
  disabled?: boolean;
  /** The toolbar's roving tabindex for each control. */
  controlProps?: (control: Control) => object;
  /** Why the change can't be made, or null when it can. */
  refuse: (change: HitPointsChange) => string | null;
  /** Makes the change, or sends it: false when it couldn't. */
  apply: (change: HitPointsChange, amount: number) => boolean;
  /** On a Controller's card the change is sent, not made: the status line says so. */
  sends?: boolean;
  /** After + : the creature toolbar's HP menu button. */
  children?: ReactNode;
}) {
  const [text, setText] = useState('');
  const [message, setMessage] = useState<{ text: string; key: number } | null>(null);

  useEffect(() => {
    if (!message) return undefined;
    const timeout = setTimeout(() => setMessage(null), HP_MESSAGE_FOR);
    return () => clearTimeout(timeout);
  }, [message]);

  const say = (said: string) =>
    setMessage((previous) => ({ text: said, key: (previous?.key ?? 0) + 1 }));

  const change = (kind: HitPointsChange) => {
    if (disabled) return;
    const entry = readHitPointsEntry(text);
    if (!entry) {
      say('Type a number or dice, like 2d6+3');
      return;
    }
    const refusal = refuse(kind);
    if (refusal) {
      say(refusal);
      return;
    }
    if (!apply(kind, entry.amount)) {
      say("Not sent: the Dungeon Master can't be reached");
      return;
    }
    say(sends ? `Sent: ${kind} ${entry.amount}` : hitPointsMessage(kind, entry));
    setText('');
  };

  const ariaDisabled = disabled ? 'true' : 'false';

  return (
    <div className="hp-field" role="group" aria-label={`${name} hit points`}>
      <Heart {...iconProps} size={18} className="hp-field--glyph" />
      <button
        type="button"
        className="creature-toolbar-button creature-toolbar-button__icon hp-field--button"
        {...controlProps('damage')}
        aria-label={`Damage ${name}`}
        {...hotkeyHint('Damage', hotkeys.damageCreature)}
        aria-disabled={ariaDisabled}
        onClick={() => change('damage')}
      >
        <Minus {...iconProps} />
      </button>
      <input
        className="hp-field--input"
        {...controlProps('hp')}
        aria-label={`Damage or heal ${name}: amount or dice`}
        aria-disabled={ariaDisabled}
        readOnly={disabled}
        placeholder="HP ±"
        value={text}
        size={5}
        autoComplete="off"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // Enter damages, Shift+Enter heals.
          if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey) return;
          e.preventDefault();
          change(e.shiftKey ? 'heal' : 'damage');
        }}
      />
      <button
        type="button"
        className="creature-toolbar-button creature-toolbar-button__icon hp-field--button"
        {...controlProps('heal')}
        aria-label={`Heal ${name}`}
        {...hotkeyHint('Heal', hotkeys.healCreature)}
        aria-disabled={ariaDisabled}
        onClick={() => change('heal')}
      >
        <Plus {...iconProps} />
      </button>
      {children}
      <span className="hp-field--status" role="status">
        {message && (
          <span key={message.key} className="hp-field--message">
            {message.text}
          </span>
        )}
      </span>
    </div>
  );
}
