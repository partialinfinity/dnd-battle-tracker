import Timer from '../page/Timer';
import type { Note as NoteData } from '../../domain/types';

export default function Note({
  note,
  number,
  round,
  secondsElapsed,
}: {
  note: NoteData;
  number: number;
  round: number;
  secondsElapsed: number;
}) {
  return (
    <div className="creature-note-list--item">
      <div className="creature-note-list--note">
        <span>
          <b>{number}.</b> {`${note.text[0].toUpperCase()}${note.text.substring(1)}`}
        </span>
        .
        <Timer
          startRound={note.appliedAtRound}
          endRound={round}
          startTime={note.appliedAtSeconds}
          endTime={secondsElapsed}
          className="creature-note-list--timer"
        />
      </div>
    </div>
  );
}
