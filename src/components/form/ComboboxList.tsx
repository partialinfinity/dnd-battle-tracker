import { useState, useRef, type ReactNode, type RefObject } from 'react';
import isHotkey from 'is-hotkey';
import Input, { type LeftControls, type RightControls, type InputHint } from './Input';
import DropdownOption from './DropdownOption';
import ComboboxLabel from './ComboboxLabel';
import { hotkeys } from '../../hotkeys/hotkeys';
import useNavigableList from '../widgets/useNavigableList';
import useAutoClosable from '../widgets/useAutoClosable';

/** An option in a combobox list. */
export type ComboboxItem = { id: string | number; text: string | number; title?: string };

export type ComboboxListProps<Item extends ComboboxItem> = {
  value: string | number;
  /** Called with the typed text, or with the text of the item chosen. */
  setValue: (value: Item['text'] | string) => void;
  list: Item[];
  id: string;
  dropdownId: string;
  dropdownLabel?: string;
  label: ReactNode;
  inputAriaLabel?: string;
  inputAriaLabelItemSelected?: string;
  listAriaLabel?: string;
  rightControls?: RightControls;
  rightControlsItemSelected?: RightControls;
  leftControls?: LeftControls;
  leftControlsItemSelected?: LeftControls;
  /** Called from the Input's submit buttons, so needed only with controls. */
  handleSubmit?: (leftSubmit: boolean, selectedItem: Item | null) => void;
  onItemSubmit?: (item: Item) => void;
  formHandler?: (leftSubmit: null, selectedItem: Item | null) => void;
  handleRemoveItem?: (item: Item) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  error?: string;
  customClasses?: string;
  spellCheck?: boolean;
  /** The most characters its input takes. */
  maxLength?: number;
  placeholder?: string;
  decoration?: ReactNode;
  required?: boolean;
  validate?: (value: string | number | undefined) => unknown;
  resetOnSubmit?: boolean;
  inputHint?: InputHint;
};

export default function ComboboxList<Item extends ComboboxItem>({
  value,
  setValue,
  list,
  id,
  dropdownId,
  dropdownLabel,
  label,
  inputAriaLabel,
  inputAriaLabelItemSelected,
  listAriaLabel,
  rightControls,
  rightControlsItemSelected,
  leftControls,
  leftControlsItemSelected,
  handleSubmit,
  onItemSubmit,
  formHandler,
  handleRemoveItem,
  inputRef,
  error,
  customClasses,
  spellCheck,
  maxLength,
  placeholder,
  decoration,
  required,
  validate,
  resetOnSubmit = true,
  inputHint,
}: ComboboxListProps<Item>) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const ownInputRef = useRef<HTMLInputElement>(null);
  const internalInputRef = inputRef || ownInputRef;
  const [expanded, setExpanded] = useState(false);
  const [focusedItem, setFocusedItem] = useNavigableList({
    count: list.length,
    parentRef: internalInputRef,
    onNavigate: () => !expanded && setExpanded(true),
  });
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const hasList = list.length > 0;
  const focusedOption = focusedItem !== null ? list[focusedItem] : null;
  const activeOptionId = focusedOption ? `combobox-dropdown-${id}-${focusedOption.id}` : '';
  const showList = hasList && expanded;
  const className = 'combobox';
  const classModifier = 'combobox__open';
  const inputCustomClasses = showList ? `${className} ${classModifier}` : className;
  const dropdownClassName = 'combobox-dropdown';
  const display = showList ? 'block' : 'none';

  const rControls = selectedItem ? rightControlsItemSelected : rightControls;
  const lControls = selectedItem ? leftControlsItemSelected : leftControls;
  const ariaLabel = selectedItem ? inputAriaLabelItemSelected : inputAriaLabel;

  const toggleExpanded = () => {
    setExpanded(!expanded);
  };

  const close = () => {
    setExpanded(false);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!expanded) setExpanded(true);
    if (focusedItem !== null) setFocusedItem(null);
    setValue(event.target.value);
  };

  const resetForm = () => {
    setValue('');
    setExpanded(false);
    setFocusedItem(null);
    setSelectedItem(null);
  };

  const submitHandler = (leftSubmit: boolean) => {
    if (resetOnSubmit) resetForm();
    handleSubmit?.(leftSubmit, selectedItem);
  };

  const handleEscape = () => {
    if (showList) {
      setExpanded(false);
      setFocusedItem(null);
    } else {
      resetForm();
    }
  };

  const handleItemSubmit = (item: Item) => {
    setSelectedItem(item);
    setFocusedItem(null);
    setExpanded(false);
    setValue(item.text);
    if (onItemSubmit) {
      onItemSubmit(item);
    }
    internalInputRef.current?.focus();
  };

  const handleKeyboardSubmit = (e: React.KeyboardEvent) => {
    if (focusedItem !== null) {
      e.preventDefault();
      handleItemSubmit(list[focusedItem]);
    } else if (formHandler) {
      e.preventDefault();
      if (resetOnSubmit) resetForm();
      formHandler(null, selectedItem);
    }
  };

  const handleRemoveItemHotkey = (e: React.KeyboardEvent) => {
    if (handleRemoveItem && focusedItem !== null) {
      e.preventDefault();
      handleRemoveItem(list[focusedItem]);
      const newLength = list.length - 1;
      if (focusedItem === newLength) setFocusedItem(newLength - 1);
      if (newLength === 0) resetForm();
    }
  };

  const comboBoxFormHandler = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (list.length > 0) {
      if (isHotkey(hotkeys.dropdownNavOpen, e)) setExpanded(true);
    }

    if (isHotkey('enter', e)) {
      handleKeyboardSubmit(e);
    }

    if (isHotkey(hotkeys.removeNote, e) || isHotkey(hotkeys.removeNoteAlt, e)) {
      handleRemoveItemHotkey(e);
    }
  };

  useAutoClosable({ wrapperRef, onLeave: close, onEscape: handleEscape });

  return (
    <div className={`input--form combobox-wrapper ${customClasses}`} id={id} ref={wrapperRef}>
      <Input
        ariaLabel={ariaLabel}
        ariaAutoComplete="list"
        ariaExpanded={expanded}
        ariaControls={dropdownId}
        ariaActiveDescendant={activeOptionId}
        role="combobox"
        required={required}
        label={
          <ComboboxLabel
            expanded={showList}
            label={label}
            ariaLabel={listAriaLabel}
            dropdownId={dropdownId}
            onClick={toggleExpanded}
          />
        }
        rightControls={rControls}
        leftControls={lControls}
        inputId={`combobox-${id}`}
        customClasses={inputCustomClasses}
        onClick={toggleExpanded}
        inputRef={internalInputRef}
        value={value}
        handleChange={handleChange}
        submitHandler={submitHandler}
        formHandler={comboBoxFormHandler}
        error={error}
        validate={validate}
        spellCheck={spellCheck}
        maxLength={maxLength}
        placeholder={placeholder}
        decoration={decoration}
        hint={inputHint}
      />
      <ul
        className={dropdownClassName}
        style={{ display }}
        id={dropdownId}
        role="listbox"
        aria-label={listAriaLabel}
      >
        {list.map((item, i) => {
          const selected = focusedItem === i;
          const itemClass = 'combobox-dropdown-item';
          const itemModifier = selected ? ` ${itemClass}__focused` : '';
          const itemClassName = `${itemClass}${itemModifier}`;
          const { id: itemId, text, title } = item;
          const htmlId = `combobox-dropdown-${id}-${itemId}`;
          const itemLabel = title || dropdownLabel;
          return (
            <DropdownOption
              key={htmlId}
              className={itemClassName}
              onClick={() => handleItemSubmit(item)}
              selected={selected}
              id={htmlId}
              ariaLabel={itemLabel}
              title={itemLabel}
              text={text}
            />
          );
        })}
      </ul>
    </div>
  );
}
