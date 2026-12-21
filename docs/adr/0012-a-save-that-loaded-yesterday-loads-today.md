# A save that loaded yesterday loads today

ADR 0009 checks every Battle that comes in, and refuses whole one that fails, never repairing it. The first deploy of that check refused a shared Battle a Dungeon Master was running. Their autosave held an Armor Class as the text `"20"`, which the create creature form had always kept, and it was set aside on the next reload. The app had worked the day before. Builds from before ADR 0009 could also save names, Aliases and notes longer than its limits, more than 50 notes, and more than 50 Creatures.

So a save that an older build of the app wrote is fitted to this build as it loads, not refused. Only what no build wrote is refused, as ADR 0009 says.

## How a save is fitted

- **The same value, in this build's form, with nothing lost:** an Armor Class kept as text becomes the number it holds, or none if it holds none (`src/domain/armorClass.ts`).
- **Cut to the limit:** a name or Alias past 50 characters, a note past 1,000 characters, and notes past the first 50.
- **More than 50 Creatures:** a save is read with room for up to 1,000 (`MAX_STORED_CREATURES`). The last in the initiative order are then removed, as the Dungeon Master's own remove would take them, but never the Creature whose turn it is. Their recharge prompts, Legendary Action cues, Control and turns go with them. A save of more than 1,000 is refused.
- **Values of the wrong kind** that no build wrote, such as text where a round number belongs, are refused as before.

The fitting is in `src/state/fitOlderSave.ts`. It runs after the save format conversion and before the schema, except the Creature count, which runs on the checked Battle. The save format version doesn't change: these are values an older build wrote in the same format.

## Nothing is cut silently

- **An autosave that had to be cut** loads cut, and the autosave as it was becomes the Set-aside Battle. An error says it was shortened to fit and offers it as a file.
- **A Battle file that had to be cut** loads cut, with an error saying so. The file itself is unchanged.
- An Armor Class from text isn't a cut, so it loads with no error.

## A Set-aside Battle comes back

The Set-aside Battle records why it was set aside: it failed its check, it crashed the app, or it was shortened to fit. On a reload, while the autosave is still the empty Battle that replaced it (no autosave counts as empty), a Set-aside Battle that failed its check is read again. If it now loads, it becomes the autosave and comes back as it was, sharing on its own link: it is this device's own autosave, not a file from someone else (ADR 0007). A release that reads it is the fix for what refused it.

One that crashed the app stays aside, since it would crash it again. One set aside before the reason was recorded is tried, since at worst it shows the error page once more, and Start a new battle then records the crash. One shortened to fit stays aside, since the autosave already holds it, shortened.

## Considered Options

- **Keep refusing, as ADR 0009 decided:** rejected. A Dungeon Master whose Battle worked yesterday loses it mid-campaign, with its Players' links, over a value the app itself wrote. Keeping the autosave to download doesn't make up for that.
- **Fit silently:** rejected for anything that cuts. A shortened note is a note nobody wrote, so the Battle as it was is kept to download.
- **Raise the limits so older saves pass:** rejected. The limits bound what a Battle file from someone else can make the app hold (ADR 0009). Older saves past them are rare, and a cut loses less than a refusal.
- **Raise the save format version, and convert:** rejected. The shape is the same. Older builds wrote values the format allowed, and a newer one keeps fewer.

## Consequences

- ADR 0009's "a value that fails is refused, never repaired" now holds for what no build wrote. Its consequence, that a Battle with a name past 50 characters no longer loads, is replaced: it loads with the name cut.
- Every limit added to the Battle schemas from now on comes with a fit for saves an older build wrote past it, or a reason why there can't be one.
- The create creature form now gives its Armor Class as a number, so a new save never holds it as text.
