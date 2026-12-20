# A loaded Battle file is never shared

_Supersedes part of ADR 0001_: "the secret travels in the saved battle file", as far as loading it goes.

A Battle file may come from someone else, such as an encounter a friend hands the Dungeon Master, so nothing in it about sharing is trusted. A Battle file always loads Not Shared, without its Battle ID, secret, Controllers, releases or any Creature's `controllerId`. Start Sharing always shares on a new Battle ID and secret, with no Control, even if the Battle already holds some. Autoload, a page reload, still carries on as it was: the autosave was written by this device.

Before this, a crafted file could plant its author's secret and Control. When the Dungeon Master pressed Start Sharing, or Resume on a file that opened Suspended, the author could read the Shared Battle, act as Controller of planted Creatures, and take over the Dungeon Master connection (GHSA-6mp8). In the Offline Download, a Battle file saved while sharing autosaved its secret to the `file://` origin, which every local HTML file shares in Chromium and WebKit.

## Considered Options

- **Keep the link across a file load, as an explicit choice:** rejected for now. It would need the Dungeon Master to judge whether a file is their own, and the Offline Download could never offer it.
- **Keep the identity in the file, and only refuse it at Start Sharing:** rejected. A file saved while sharing still opened Suspended, so Resume would share on it, and the Offline Download would still autosave it.

## Consequences

- Loading a file, even the Dungeon Master's own, ends sharing for the Battle it loads over. Players keep what they last saw, and sharing again gives a new link to send them.
- Saved Battle files still carry the Battle ID and secret. Loading ignores them, but anyone who reads a file saved while sharing can still connect as its Dungeon Master, until Stop Sharing.
