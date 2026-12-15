import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import Sheet from '../../widgets/Sheet';
import usePopoverDismiss from '../../widgets/usePopoverDismiss';

const focusable = 'button, a[href]';

/** A panel over the page: centred on a wide screen, a bottom sheet on a phone. */
export default function HelpPanel({
  title,
  leaving,
  onClose,
  children,
}: {
  title: string;
  leaving: boolean;
  onClose: (returnFocus: boolean) => void;
  children: ReactNode;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  usePopoverDismiss(!leaving, wrapperRef, onClose);

  useLayoutEffect(() => {
    if (!leaving) dialogRef.current?.querySelector('button')?.focus();
  }, [title, leaving]);

  // Tab stays in the panel while the page behind it is dimmed.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const dialog = dialogRef.current;
      if (e.key !== 'Tab' || !dialog) return;
      const items = [...dialog.querySelectorAll<HTMLElement>(focusable)];
      const first = items[0];
      const last = items[items.length - 1];
      const from = e.shiftKey ? first : last;
      if (document.activeElement !== from && dialog.contains(document.activeElement)) return;
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div ref={wrapperRef}>
      <Sheet
        id="help-panel"
        labelledBy="help-panel-heading"
        className="help-panel"
        leaving={leaving}
        onDismiss={() => onClose(false)}
        sheetRef={dialogRef}
        modal
      >
        <div className="help-panel--header">
          <h2 className="help-panel--heading" id="help-panel-heading">
            {title}
          </h2>
          <button type="button" aria-label="Close" title="Close" onClick={() => onClose(true)}>
            <X {...iconProps} />
          </button>
        </div>
        {children}
      </Sheet>
    </div>
  );
}
