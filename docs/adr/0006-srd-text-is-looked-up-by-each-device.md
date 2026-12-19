# SRD text is looked up by each device, never saved or sent

A Battle saves and sends only the names, levels, uses and SRD links of a Creature's spells and abilities, plus what someone typed. Each device fetches the SRD text when it is first opened and caches it. This keeps save files and relay messages small and free of copied text, and lets a Controller's device work like the Dungeon Master's.

## Considered options

- **Copy the text onto the Creature.** It would always be readable offline, but every save and every message would carry it, and it would go stale.
- **Commit the SRD text to the repo.** It would work offline from the start, at the cost of a second copy of the SRD to keep up to date (see ADR 0005).

## Consequences

Text never opened on a device can't be read offline, the Offline Download included.
