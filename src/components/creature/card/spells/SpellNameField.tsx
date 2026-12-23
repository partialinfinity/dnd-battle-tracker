import type { RefObject } from 'react';
import ComboboxList, { type ComboboxItem } from '../../../form/ComboboxList';
import SrdInfo, { type SrdMatch } from './SrdInfo';

/**
 * An Add form's name: a search that takes what is typed too, with an ⓘ once it
 * matches the SRD. Under it, what was last added, or how the search is doing.
 */
export default function SpellNameField({
  id,
  label,
  selectLabel,
  resultsLabel,
  name,
  onChange,
  onSubmit,
  results,
  match,
  added,
  message,
  inputRef,
}: {
  id: string;
  label: string;
  /** What choosing a result does: "Select spell". */
  selectLabel: string;
  resultsLabel: string;
  name: string;
  onChange: (name: string) => void;
  /** Enter, with no result picked out. */
  onSubmit: () => void;
  results: ComboboxItem[];
  match: SrdMatch | null;
  /** The name last added, until another is typed. */
  added: string;
  message: string | null;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <>
      <div className="spell-add--name">
        <ComboboxList
          value={name}
          setValue={(value) => onChange(String(value))}
          list={results}
          id={id}
          dropdownId={`${id}-dropdown`}
          dropdownLabel={selectLabel}
          label={label}
          inputAriaLabel={label}
          inputAriaLabelItemSelected={label}
          listAriaLabel={resultsLabel}
          formHandler={onSubmit}
          resetOnSubmit={false}
          spellCheck={false}
          inputRef={inputRef}
        />
        {match && <SrdInfo key={match.name} match={match} />}
      </div>
      <p role="status" className="spell-add--status">
        {!name && added ? `Added ${added}` : message}
      </p>
    </>
  );
}
