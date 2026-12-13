import { useEffect, useRef, useState } from 'react';
import DisplayNameField from './DisplayNameField';

/**
 * Asked once for each Player identity, before the battle shows: an optional
 * name for the Dungeon Master to know the Player by. It never authorises
 * anything. A modal dialog: the page behind it is inert until the Player joins.
 */
export default function JoinDialog({ onJoin }: { onJoin: (displayName: string) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="alert-dialog join-dialog"
      aria-labelledby="join-dialog-heading"
      // Joining is the only way on: Escape doesn't close it.
      onCancel={(e) => e.preventDefault()}
    >
      <h2 id="join-dialog-heading" className="alert-dialog--header">
        Join the battle
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onJoin(name);
        }}
      >
        <DisplayNameField id="join-dialog-name" value={name} onChange={setName} />
        <div className="alert-dialog--buttons join-dialog--buttons">
          <button type="button" className="share-button" onClick={() => onJoin('')}>
            Join without a name
          </button>
          <button type="submit" className="share-button share-button__outline">
            Join
          </button>
        </div>
      </form>
    </dialog>
  );
}
