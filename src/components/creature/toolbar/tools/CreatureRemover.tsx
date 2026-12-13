import { useState, useRef } from 'react';
import { Trash } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import AlertDialog from '../../../widgets/AlertDialog';
import type { Creature } from '../../../../domain/types';
import type { CreatureManagement } from '../../../app/creatureManagement';

export default function CreatureRemover({
  creature,
  removeCreature,
  disabled,
}: { creature: Creature; disabled?: boolean } & Pick<CreatureManagement, 'removeCreature'>) {
  const [removing, setRemoving] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { name, id } = creature;
  const ariaDisabled = disabled ? 'true' : 'false';
  const onClick = () => {
    if (!disabled) setRemoving(true);
  };
  const onConfirm = () => {
    if (!disabled) removeCreature(id);
  };
  const onCancel = () => {
    setRemoving(false);
    buttonRef.current?.focus();
  };
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const confirmationMessage = `Are you sure you want to remove ${name}?`;

  return (
    <>
      <button
        aria-label={`remove ${name}`}
        aria-disabled={ariaDisabled}
        className={textButtonClass}
        onClick={onClick}
        type="button"
        ref={buttonRef}
      >
        <Trash {...iconProps} />
        Remove
      </button>
      <AlertDialog
        show={removing}
        message={confirmationMessage}
        onYes={onConfirm}
        onNo={onCancel}
      />
    </>
  );
}
