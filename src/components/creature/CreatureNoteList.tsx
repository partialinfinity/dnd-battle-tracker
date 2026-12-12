import Condition from './Condition';
import Note from './Note';
import type { DisplayedCondition, Note as NoteData } from '../../domain/types';

type NoteListProps = {
  creatureId: number;
  label: string;
  round: number;
  secondsElapsed: number;
} & (
  | { noteList: DisplayedCondition[]; isConditionList: true }
  | { noteList: NoteData[]; isConditionList?: false }
);

function CreatureNoteList({
  creatureId,
  label,
  noteList,
  round,
  secondsElapsed,
  isConditionList,
}: NoteListProps) {
  if (noteList.length === 0) {
    return undefined;
  }

  const renderCondition = (condition: DisplayedCondition) => (
    <Condition
      condition={condition}
      round={round}
      secondsElapsed={secondsElapsed}
      key={condition.id}
    />
  );

  const renderNote = (note: NoteData, number: number) => (
    <Note
      note={note}
      number={number}
      round={round}
      secondsElapsed={secondsElapsed}
      key={`${note.id}-${creatureId}`}
    />
  );

  const firstNote = noteList[0];
  const otherNotes = noteList.slice(1);
  const labelKey = isConditionList ? `first-condition-${creatureId}` : `first-note-${creatureId}`;

  return (
    <>
      <div key={labelKey} className="avoid-break">
        <div className="creature-note-list--label">{label}</div>
        {isConditionList
          ? renderCondition(firstNote as DisplayedCondition)
          : renderNote(firstNote as NoteData, 1)}
      </div>
      {isConditionList
        ? (otherNotes as DisplayedCondition[]).map((note) => renderCondition(note))
        : (otherNotes as NoteData[]).map((note, i) => renderNote(note, i + 2))}
    </>
  );
}

export default CreatureNoteList;
