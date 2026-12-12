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

### Sharing

**Shared Battle**:
The player-safe projection of a Battle that the Dungeon Master publishes, keyed by a Battle ID.
_Avoid_: synced battle, online battle

**Battle ID**:
The short identifier in a share link that lets a Player find a Shared Battle.
_Avoid_: room code, session id

**Player Session**:
A Player's live view of one Shared Battle.
_Avoid_: player app, spectator mode
