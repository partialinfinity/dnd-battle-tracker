# D&D Battle Tracker

A tool a Dungeon Master runs during combat to track initiative, hit points and conditions, and optionally share a live, read-only view of the battle with their players.

## Language

### People

**Dungeon Master**:
The person running the battle; the only one who changes it.
_Avoid_: DM (in prose), GM, host, owner

**Player**:
A person following a Shared Battle from their own device, read-only.
_Avoid_: viewer, guest, client

### The battle

**Battle**:
One combat encounter: its creatures, the current round and whose turn it is.
_Avoid_: encounter, game, session

**Creature**:
A participant in a Battle, whether a player character, monster or NPC.
_Avoid_: combatant, entity, token

**Offline Download**:
The single-file copy of the Dungeon Master's tool attached to each release, which runs without the internet and can't share a Battle.
_Avoid_: offline build, release zip, offline mode

### Sharing

**Shared Battle**:
The player-safe projection of a Battle that the Dungeon Master publishes, keyed by a Battle ID.
_Avoid_: synced battle, online battle

**Battle ID**:
The short identifier in a share link that lets a Player find a Shared Battle.
_Avoid_: room code, session id

**Start Sharing**:
The Dungeon Master begins publishing a Battle as a Shared Battle, giving it a Battle ID if it has none.

**Suspended**:
A Shared Battle the Dungeon Master has paused: nothing new reaches Players, its Battle ID keeps working, and Players wait until the Dungeon Master resumes it.
_Avoid_: off, disabled, paused

**Stop Sharing**:
The Dungeon Master ends a Shared Battle for good: its Battle ID is abandoned and its link no longer works.
_Avoid_: disable, unshare

**Player Session**:
A Player's live view of one Shared Battle.
_Avoid_: player app, spectator mode
