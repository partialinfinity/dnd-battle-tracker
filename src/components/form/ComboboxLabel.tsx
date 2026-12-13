import type { ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export default function ComboboxLabel(
  expanded: boolean,
  label: ReactNode,
  ariaLabel: string | undefined,
  dropdownId: string,
  onClick: () => void,
) {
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
        <Chevron size={16} strokeWidth={1.75} aria-hidden="true" style={{ marginLeft: '5px' }} />
      </button>
    </>
  );
}
