import { useEffect, useRef, useState } from 'react';
import { MAX_DISPLAY_NAME_LENGTH } from '../../sharing/playerIdentity';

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
        <label className="join-dialog--label" htmlFor="join-dialog-name">
          Your name (optional): it helps the Dungeon Master pick you when they hand out Creatures
        </label>
        <input
          id="join-dialog-name"
          className="input join-dialog--input"
          autoComplete="nickname"
          maxLength={MAX_DISPLAY_NAME_LENGTH}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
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
