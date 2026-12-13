import { useLayoutEffect, useRef } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';
import ActiveCreatureIcon from '../glyphs/ActiveCreatureIcon';

function CreatureExpander({
  classes,
  active,
  expanded,
  name,
  expandHandler,
  focused,
}: {
  classes: string;
  active: boolean;
  expanded: boolean;
  name: string;
  expandHandler: () => void;
  focused: boolean;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const buttonTitle = expanded ? 'Collapse creature' : 'Expand creature';
  const buttonIcon = expanded ? <ChevronUp {...iconProps} /> : <ChevronDown {...iconProps} />;
  const buttonAriaLabel = expanded ? `collapse ${name}` : `expand ${name}`;

  const baseClass = 'creature-expander-button';
  const modifierClass = active ? `${baseClass}__disabled` : '';
  const className = `${baseClass} ${modifierClass} ${classes}`;

  useLayoutEffect(() => {
    if (focused) {
      buttonRef.current?.focus({ preventScroll: true });
    }
  }, [focused]);

  const onClick = () => {
    if (!active) {
      expandHandler();
    }
  };

  return (
    <button
      aria-label={buttonAriaLabel}
      className={className}
      title={buttonTitle}
      onClick={onClick}
      type="button"
      ref={buttonRef}
      aria-disabled={active}
      aria-expanded={expanded}
    >
      {name}
      {!active && <div className="creature-expander-icon">{buttonIcon}</div>}
      {active && <ActiveCreatureIcon className="creature-expander-icon" />}
    </button>
  );
}

export default CreatureExpander;
