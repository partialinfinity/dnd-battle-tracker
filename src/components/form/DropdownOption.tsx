import { useRef, useEffect, type ReactNode } from 'react';

export default function DropdownOption({
  className,
  onClick,
  selected,
  id,
  ariaLabel,
  text,
  title,
}: {
  className: string;
  onClick: () => void;
  selected: boolean;
  id: string;
  ariaLabel?: string;
  text: ReactNode;
  title?: string;
}) {
  const liRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (selected) liRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selected]);

  return (
    /* eslint-disable jsx-a11y-x/click-events-have-key-events */
    <li
      className={className}
      role="option"
      onClick={onClick}
      aria-selected={selected}
      id={id}
      title={title}
      aria-label={ariaLabel}
      ref={liRef}
    >
      {text}
    </li>
    /* eslint-enable jsx-a11y-x/click-events-have-key-events */
  );
}
