# The 2024 SRD, with a generated initiative table

The tracker reads monsters and spells from dnd5eapi's 2024 API (SRD 5.2), through one module (`src/srd`) that keeps everything about the provider to itself.

A 2024 stat block has its own initiative bonus, which can be far from the Dexterity modifier: an Adult Red Dragon has Dexterity 10 and Initiative +12. About a third of monsters differ. dnd5eapi doesn't publish the bonus. Open5e does, so `scripts/generate-initiative.ts` writes it to a committed table (`src/srd/initiativeBonuses.json`), and the app never calls Open5e.

## Considered Options

- **Stay on the 2014 rules**, where the Dexterity modifier is the initiative bonus: rejected in favour of current monsters.
- **Move to Open5e**: rejected for now, because it gives spellcasting only as prose, so spells would have to be parsed out of text.
- **Ask Open5e while the app runs**: rejected, as a second live dependency for one number that doesn't change.

## Consequences

- Rerun the script when the SRD's monsters change. It fails if a monster has no bonus. A monster added since falls back to its Dexterity modifier.
- 2024 monsters have no spell slots, so none are prefilled.
- There is no adapter interface between the module and dnd5eapi until there is a second provider.
