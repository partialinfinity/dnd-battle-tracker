import { useEffect, useRef, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';

// A native <dialog> opened with showModal(): the page behind it is inert and
// keeps focus inside it. Escape answers No. Closing returns focus to the
// control that was focused when it opened.
export default function AlertDialog({
  show,
  message,
  onNo,
  onYes,
}: {
  show: boolean;
  message: ReactNode;
  onNo: () => void;
  onYes: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const noRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!show || !dialog) return undefined;

    const opener = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    noRef.current?.focus();

    return () => {
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, [show]);

  // The browser's own close request (Escape, or a phone's back gesture) is
  // answered as No, and the dialog stays open until its owner hides it.
  const onCancel = (e: React.SyntheticEvent) => {
    e.preventDefault();
    onNo();
  };

  // Handling Escape here also stops the browser sending a close request.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onCancel(e);
  };

  const clickNo = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onNo();
  };

  if (!show) return null;

  return (
    <dialog
      role="alertdialog"
      className="alert-dialog"
      aria-labelledby="dialog_label"
      aria-describedby="dialog_desc"
      id="alertdialog"
      ref={dialogRef}
      onCancel={onCancel}
      onKeyDown={onKeyDown}
    >
      <h2 id="dialog_label" className="alert-dialog--header">
        Confirmation
      </h2>
      <div id="dialog_desc">
        <p>{message}</p>
      </div>
      <div className="alert-dialog--buttons">
        <button
          type="button"
          onClick={clickNo}
          className="alert-dialog--button"
          id="alertdialog-no"
          ref={noRef}
        >
          <X {...iconProps} />
          No
        </button>
        <button type="button" onClick={onYes} className="alert-dialog--button" id="alertdialog-yes">
          <Check {...iconProps} />
          Yes
        </button>
      </div>
    </dialog>
  );
}
