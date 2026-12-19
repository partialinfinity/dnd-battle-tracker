import type { CSSProperties, ReactNode, Ref } from 'react';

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
  modal,
  style,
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
  /** It dims the page at every width, so nothing behind it is in play. */
  modal?: boolean;
  /** Where it sits when it is not a sheet: the stylesheet drops this on a phone. */
  style?: CSSProperties;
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
        aria-modal={modal}
        aria-labelledby={labelledBy}
        className={`sheet ${className} ${leaving ? 'sheet__leaving' : ''}`}
        ref={sheetRef}
        style={style}
      >
        {children}
      </div>
    </>
  );
}
