import type { ToolButtonProps } from '../toolbar';
import { HeartCrack, HeartPulse } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';

export default function StatusTool({
  creature,
  onFocus,
  onClick,
  tabIndex,
  buttonRef,
  creatureManagement,
  focused,
}: ToolButtonProps) {
  const { alive, id } = creature;
  const { killCreature, stabilizeCreature } = creatureManagement;
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const mediumButtonClass = `${buttonClass}__medium`;
  const focusedButtonClass = focused ? `${buttonClass}__focused` : '';
  const statusToolTitle = alive ? 'Kill' : 'Stabilize';
  const onClickStatus = () => {
    if (alive) {
      killCreature(id);
    } else {
      stabilizeCreature(id);
    }
    onClick();
  };

  return (
    <button
      className={`${textButtonClass} ${mediumButtonClass} ${focusedButtonClass}`}
      type="button"
      ref={buttonRef}
      onFocus={onFocus}
      onClick={onClickStatus}
      tabIndex={tabIndex}
      aria-pressed={!alive}
    >
      {alive ? <HeartCrack {...iconProps} /> : <HeartPulse {...iconProps} />}
      {statusToolTitle}
    </button>
  );
}
