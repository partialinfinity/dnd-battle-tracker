import type { ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

/** A combobox's label, with the button that opens and closes its list. */
export default function ComboboxLabel({
  expanded,
  label,
  ariaLabel,
  dropdownId,
  onClick,
}: {
  expanded: boolean;
  label: ReactNode;
  ariaLabel?: string;
  dropdownId: string;
  onClick: () => void;
}) {
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <>
      {label}
      <button
        className="combobox-dropdown-expander"
        type="button"
        tabIndex={-1}
        aria-label={ariaLabel}
        title={ariaLabel}
        aria-expanded={expanded}
        aria-controls={dropdownId}
        onClick={onClick}
      >
        <Chevron size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </>
  );
}
