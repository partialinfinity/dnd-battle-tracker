import type { ReactNode, Ref } from 'react';
import { MAX_DISPLAY_NAME_LENGTH } from '../../sharing/playerIdentity';
import { withoutHiddenCharactersInLine } from '../../util/text';

/** A Player's display name, as they join and as they rename themselves. */
export default function DisplayNameField({
  id,
  value,
  onChange,
  inputRef,
  children,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  /** Beside the field: a Save button. */
  children?: ReactNode;
}) {
  return (
    <>
      <label className="display-name--label" htmlFor={id}>
        Your name (optional): it helps the Dungeon Master pick you when they hand out Creatures
      </label>
      <div className="display-name--row">
        <input
          id={id}
          ref={inputRef}
          className="input display-name--input"
          autoComplete="nickname"
          maxLength={MAX_DISPLAY_NAME_LENGTH}
          value={value}
          // The Dungeon Master would ignore a name holding them (ADR 0008).
          onChange={(e) => onChange(withoutHiddenCharactersInLine(e.target.value))}
        />
        {children}
      </div>
    </>
  );
}
