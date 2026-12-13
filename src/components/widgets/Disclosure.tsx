import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export default function Disclosure({
  id,
  name,
  children,
}: {
  id: string;
  name: ReactNode;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const display = expanded ? 'block' : 'none';

  const toggleExpanded = () => {
    setExpanded(!expanded);
  };

  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <>
      <dt>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={toggleExpanded}
          className="button__help"
        >
          <Chevron size={16} strokeWidth={1.75} aria-hidden="true" />
          {name}
        </button>
      </dt>
      <dd>
        <div data-testid={id} id={id} style={{ display }}>
          {children}
        </div>
      </dd>
    </>
  );
}
