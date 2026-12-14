import { useEffect, useRef, useState } from 'react';
import { Check, Hand, PenLine } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';
import Input from '../form/Input';
import { MAX_CREATURE_NAME_LENGTH } from '../../state/CreatureManager';
import type { Creature } from '../../domain/types';
import type { ControllerMode } from './controllerMode';

/**
 * More (⋯) on a Controller's own card: the name, unless the Dungeon Master
 * gave it an Alias, what other Players can't see of it, and Release Control,
 * confirmed in place. Nothing Battle-wide: no Alias, Lock, Shown to Players
 * or Remove (ADR 0004).
 */
export default function ControllerMoreMenu({
  creature,
  controller,
}: {
  creature: Creature;
  controller: ControllerMode;
}) {
  const { id, name, shownToPlayers, hitPointsShownToPlayers } = creature;
  const [confirming, setConfirming] = useState(false);
  const keepIt = useRef<HTMLButtonElement>(null);
  const releaseButton = useRef<HTMLButtonElement>(null);

  // Asked to confirm, focus lands on the safe choice.
  useEffect(() => {
    if (confirming) keepIt.current?.focus();
  }, [confirming]);
  const aliased = 'aliased' in creature && !!creature.aliased;
  const [value, setValue] = useState(name);
  const tooLong = value.trim().length > MAX_CREATURE_NAME_LENGTH;

  const submit = () => {
    const next = value.trim();
    if (!next || tooLong || next === name) return;
    controller.send({ op: 'setName', creatureId: id, name: next });
  };

  return (
    <div className="creature-toolbar--grid creature-toolbar--entrance">
      {aliased ? (
        <p className="creature-tool-menu--hint">
          The Dungeon Master named it: you can&apos;t rename it.
        </p>
      ) : (
        <Input
          name="creature-toolbar-name"
          inputId={`name-${id}`}
          label={
            <>
              <PenLine size={14} aria-hidden="true" /> Name
            </>
          }
          ariaLabel={`Name for ${name}`}
          value={value}
          spellCheck={false}
          error={tooLong ? `At most ${MAX_CREATURE_NAME_LENGTH} characters` : undefined}
          handleChange={(event) => setValue(event.target.value)}
          formHandler={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              submit();
            }
          }}
          submitHandler={submit}
          rightControls={{ rightTitle: 'Rename', RightSubmitIcon: <Check {...iconProps} /> }}
        />
      )}
      {!shownToPlayers && (
        <p className="creature-tool-menu--hint">
          Hidden from other Players: only you and the Dungeon Master see it.
        </p>
      )}
      {shownToPlayers && !hitPointsShownToPlayers && (
        <p className="creature-tool-menu--hint">Its HP is hidden from other Players.</p>
      )}
      {/* The button stays as the confirm opens, so the menu keeps it in view. */}
      <div className="creature-tool-menu--buttons">
        <button
          type="button"
          className="creature-toolbar-button"
          ref={releaseButton}
          aria-expanded={confirming}
          onClick={() => setConfirming(true)}
        >
          <Hand {...iconProps} />
          Release Control…
        </button>
      </div>
      {confirming && (
        <div
          // In place, not a modal dialog: the rest of the card stays as it was.
          className="release-confirm"
          role="group"
          aria-labelledby={`release-${id}`}
          aria-describedby={`release-${id}-what`}
        >
          <p>
            <strong id={`release-${id}`}>Release Control of {name}?</strong>{' '}
            <span id={`release-${id}-what`}>
              You can&apos;t undo this: only the Dungeon Master can give it back
            </span>
          </p>
          <div className="release-confirm--buttons">
            <button
              type="button"
              className="creature-toolbar-button release-confirm--release"
              onClick={() => controller.send({ op: 'releaseControl', creatureId: id })}
            >
              Release Control
            </button>
            <button
              type="button"
              className="creature-toolbar-button"
              ref={keepIt}
              onClick={() => {
                setConfirming(false);
                releaseButton.current?.focus();
              }}
            >
              Keep it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
