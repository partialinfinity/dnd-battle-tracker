// A Controller's part (ADR 0004): their ControllerView, sealed with AES-256-GCM
// under a key derived from their Player key (playerKeys.ts), so only they
// can open it, though every link holder receives it inside the battle message.
// It carries no counter: a fresh IV each time it is sealed.

import { fromBase64Url, toBase64Url } from './base64url';
import { openMessage, sealMessage } from './battleKey';
import type { ControllerView } from './protocol';
import { readControllerView } from './messageSchema';

export async function sealView(viewKey: CryptoKey, view: ControllerView): Promise<string> {
  return toBase64Url(await sealMessage(viewKey, JSON.stringify(view)));
}

/** The view a part holds, checked (ADR 0009), or null if it doesn't open or isn't one. */
export async function openView(viewKey: CryptoKey, part: string): Promise<ControllerView | null> {
  try {
    const text = await openMessage(viewKey, fromBase64Url(part));
    return text === null ? null : readControllerView(text);
  } catch {
    return null;
  }
}
