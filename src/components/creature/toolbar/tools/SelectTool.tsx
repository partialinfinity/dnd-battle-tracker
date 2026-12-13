import type { ToolButtonProps } from '../toolbar';
import { useEffect } from 'react';

// Selecting a creature: a plain checkbox, labelled Select.
export default function SelectTool({
  creature,
  creatureManagement,
  onFocus,
  onClick,
  tabIndex,
  buttonRef,
  toolMenuId,
  focused,
}: ToolButtonProps) {
  const { selected, id } = creature;
  const { toggleSelect } = creatureManagement;
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const mediumButtonClass = `${buttonClass}__medium`;
  const focusedButtonClass = focused ? `${buttonClass}__focused` : '';
  const checkboxId = `${toolMenuId}-select`;

  const onChange = () => {
    toggleSelect(id);
    onClick();
  };

  // Enter selects too, as it did when Select was a button.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onChange();
    }
  };

  useEffect(() => {
    if (selected) buttonRef?.current?.focus();
  }, [buttonRef, selected]);

  return (
    <label
      className={`button ${textButtonClass} ${mediumButtonClass} ${focusedButtonClass} creature-toolbar-select`}
      htmlFor={checkboxId}
    >
      <input
        type="checkbox"
        className="creature-toolbar-checkbox"
        // The toolbar focuses each control through this ref.
        ref={buttonRef as unknown as React.RefObject<HTMLInputElement | null>}
        onFocus={onFocus}
        onChange={onChange}
        onKeyDown={onKeyDown}
        tabIndex={tabIndex}
        id={checkboxId}
        checked={!!selected}
      />
      <span className={`${buttonClass}--text`}>Select</span>
    </label>
  );
}
