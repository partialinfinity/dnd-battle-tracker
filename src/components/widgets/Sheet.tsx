import type { ReactNode, Ref } from 'react';

/**
 * A phone's bottom sheet: a dialog that rises over a scrim, and drops as it
 * leaves. On a wider screen it is whatever its own class makes it (the Share
 * popover), and the scrim is not shown.
 */
export default function Sheet({
  id,
  className,
  labelledBy,
  leaving,
  onDismiss,
  sheetRef,
  children,
}: {
  id: string;
  className: string;
  labelledBy: string;
  /** It is on its way out: the exit motion plays. */
  leaving: boolean;
  /** A tap on the scrim. */
  onDismiss: () => void;
  sheetRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <>
      <div
        className={`sheet-scrim ${leaving ? 'sheet-scrim__leaving' : ''}`}
        onClick={onDismiss}
        aria-hidden="true"
      />
      <div
        id={id}
        role="dialog"
        aria-labelledby={labelledBy}
        className={`sheet ${className} ${leaving ? 'sheet__leaving' : ''}`}
        ref={sheetRef}
      >
        {children}
      </div>
    </>
  );
}
