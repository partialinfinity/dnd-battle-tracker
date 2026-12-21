# D&D Battle Tracker

A tool a Dungeon Master runs during combat to track initiative, hit points and conditions, and optionally share a live, read-only view of the battle with their players.

## Language

### People

**Dungeon Master**:
The person running the battle; the only one who changes the Battle as a whole.
_Avoid_: DM (in prose), GM, host, owner

**Player**:
A person following a Shared Battle from their own device, read-only, except for the Creatures they Control.
_Avoid_: viewer, guest, client

**Controller**:
The Player holding Control of a Creature. A Player can Control many Creatures, and a Creature has at most one Controller. Granting its Control to another Player moves it.

**Player identity**:
Who a Player is to the Dungeon Master, generated for each Player device and Battle. Control is granted to it, so other link holders can't impersonate a Controller. It can't be moved to another device.

**Display name**:
An optional name a Player chooses to help the Dungeon Master pick them. It never authorises anything.
_Avoid_: username, nickname, Alias (which names a Creature)

### Control

**Control**:
The right to edit a Creature from a Player's own device. The Dungeon Master _grants Control_ of a Creature to a Player, and can _Revoke Control_.
_Avoid_: co-control, assign, delegate

**Release Control**:
A Controller gives up Control of their own Creature. Only the Dungeon Master grants it again: until the next turn, the card's **Give back** grants it straight back to them.

### The battle

**Battle**:
One combat encounter: its creatures, the current round and whose turn it is.
_Avoid_: encounter, game, session

**Creature**:
A participant in a Battle, whether a player character, monster or NPC.
_Avoid_: combatant, entity, token

**Active Creature**:
The Creature whose turn it currently is in the Battle's initiative order.
_Avoid_: current character, current turn, active combatant

**Limited Use**:
Something a Creature can do a set number of times before it must be restored.
_Avoid_: per-day spell, charge

**Recharge**:
A Limited Use that comes back on a d6 roll at the start of the Creature's turn.

**Ability**:
Something a Creature does that isn't a spell, such as a dragon's Fire Breath. The tracker keeps one only as a Limited Use with no spells, or as a Legendary Action; attacks and traits stay in the stat block.
_Avoid_: feature, power

**Reaction**:
Something a Creature does in response to a trigger, on any turn, such as an Opportunity Attack. Once it takes one, it can't take another until its next turn starts, so it isn't counted by the round. A Legendary Action isn't a Reaction.

**Legendary Action**:
An action a Creature takes just after another Creature's turn, paid for from its own pool of uses.

**Legendary Resistance**:
A limited number of times a Creature can turn a failed saving throw into a success.

**Alias**:
The name Players see for a Creature in place of its own name, so a Ghost can appear as "Mysterious glowing shape" while the Dungeon Master still sees what it is.
_Avoid_: display name, nickname, player name

**Set-aside Battle**:
The autosave that failed its check, crashed the app, or had to be shortened to fit, kept so the Dungeon Master can download it as a Battle file. There is only ever one, the latest. One that failed its check comes back on a reload once a release reads it, while the Battle that replaced it is still empty.
_Avoid_: backup, corrupt save, recovered battle

**Offline Download**:
The single-file copy of the Dungeon Master's tool attached to each release, which runs without the internet and can't share a Battle.
_Avoid_: offline build, release zip, offline mode

**Hosted app**:
The Battle Tracker served from the web, which can be installed as a PWA and is the only version that can share a Battle.
_Avoid_: live app, live application, live site

### Spells and abilities

**Spell slot**:
A levelled resource a Creature spends to cast a spell.

**Legendary Action pool**:
The Legendary Action uses a Creature has, refilled at the start of its turn.

**Legendary Action cue**:
The Dungeon Master's reminder, during another Creature's turn, that a Creature can take a Legendary Action as that turn ends. It goes once the Creature takes one or the Dungeon Master presses Skip, until the next turn.
_Avoid_: prompt (a Recharge's roll is a prompt)

### Sharing

**Shared Battle**:
The player-safe projection of a Battle that the Dungeon Master publishes, keyed by a Battle ID.
_Avoid_: synced battle, online battle

**Battle ID**:
The identifier in a share link that the relay routes a Shared Battle by. It finds the Shared Battle but isn't enough on its own to read it: that takes the Battle Key. People see only its first 12 characters, as XXXX-XXXX-XXXX.
_Avoid_: room code, session id

**Battle Key**:
The secret in a share link that lets a Player read a Shared Battle. Everything the Dungeon Master sends Players is encrypted with it, so the relay can't read it. Anyone holding the whole link holds the key.
_Avoid_: password, token, share code

**Start Sharing**:
The Dungeon Master begins publishing a Battle as a Shared Battle, always on a new Battle ID and with no Control, whatever the Battle held before (ADR 0007).

**Suspended**:
A Shared Battle the Dungeon Master has paused: nothing new reaches Players, its Battle ID keeps working, and Players wait until the Dungeon Master resumes it.
_Avoid_: off, disabled, paused

**Stop Sharing**:
The Dungeon Master ends a Shared Battle for good: its Battle ID and Battle Key are abandoned and its link no longer works.
_Avoid_: disable, unshare

**Player Session**:
A Player's live view of one Shared Battle.
_Avoid_: player app, spectator mode

**Shown to Players**:
A Creature, or its hit points, that appears in the Shared Battle. Its opposite is **Hidden from Players**: kept out of the Shared Battle, so Players don't see it at all.
_Avoid_: shared, unshared (sharing is what a Battle does)
