// What the Dungeon Master is shown about sharing: the Share button's status
// word, and the notice for a problem, if any.

import type { SharingState } from '../domain/types';
import type { SharingNotice } from './useDungeonMasterSharing';

export const MOVED_MESSAGE = 'Sharing moved to another tab. Resume here to take it back.';
export const REFUSED_MESSAGE =
  'The sharing server closed this connection for going over its limits. Suspend and resume sharing to try again.';
export const TOO_BIG_MESSAGE =
  'This battle is too big to share, so Players are not seeing the latest changes.';
export const UNREACHABLE_MESSAGE =
  "Sharing isn't reaching your Players: the sharing server can't be reached. Retrying…";
export const SUSPENDED_MESSAGE = 'Sharing is Suspended: Players keep the last view they saw.';

export type SharingTone = 'off' | 'live' | 'paused' | 'warn';

export type SharingStatus = {
  /** The button's text on a desktop or tablet. */
  word: string;
  /** The button's value on a phone, under the label "Sharing". */
  phoneWord: string;
  tone: SharingTone;
  /** The button's accessible name, which always carries the state. */
  name: string;
};

/** A problem to show, with what the Dungeon Master can do about it. */
export type SharingNoticeInfo = { text: string; action?: 'resume' | 'retry' };

const problems = {
  refused: { text: REFUSED_MESSAGE, action: 'retry' },
  tooBig: { text: TOO_BIG_MESSAGE },
  unreachable: { text: UNREACHABLE_MESSAGE },
} as const satisfies Record<string, SharingNoticeInfo>;

const isProblem = (notice: SharingNotice): notice is keyof typeof problems =>
  notice !== null && notice in problems;

export function sharingNotice(
  sharing: SharingState,
  notice: SharingNotice,
): SharingNoticeInfo | null {
  if (notice === 'moved') return { text: MOVED_MESSAGE, action: 'resume' };
  // Connection problems last only while connected: suspending ends them.
  if (sharing === 'sharing' && isProblem(notice)) return { ...problems[notice] };
  return null;
}

// The name holds the text of both layouts: the desktop's word, and the phone's
// "Sharing" over its short word.
function status(word: string, tone: SharingTone, phoneWord = word): SharingStatus {
  const prefix = phoneWord === word ? 'Sharing' : `Sharing ${phoneWord}`;
  return { word, phoneWord, tone, name: `${prefix}: ${word}` };
}

export function sharingStatus(sharing: SharingState, notice: SharingNotice): SharingStatus {
  if (notice === 'moved') return status('In another tab', 'warn', 'Problem');
  if (sharingNotice(sharing, notice)) return status('Not reaching Players', 'warn', 'Problem');
  if (sharing === 'sharing') return status('Live', 'live');
  if (sharing === 'suspended') return status('Suspended', 'paused');
  return { word: 'Share', phoneWord: 'Off', tone: 'off', name: 'Share: Sharing Off' };
}
