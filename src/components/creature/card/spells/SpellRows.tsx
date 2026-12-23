import type { ReactNode } from 'react';
import SpellPopover from './SpellPopover';
import SpellDetails from './SpellDetails';
import LegendaryCuePrompt from './LegendaryCuePrompt';
import Pips from './Pips';
import { DetailsPill, LegendaryActionPill, SpellPill } from './SpellPill';
import type { SpellEdits } from './spellEdits';
import type { SpellLineText } from './SpellLine';
import spellSpending from './spellSpending';
import useSpellPreview from './useSpellPreview';
import { USED_AS, type UsedAs } from './SpellUseFields';
import { limitLabel, spellRows } from '../../../../display/spellRows';
import type { DisplayedCreature, SpellLevel } from '../../../../domain/types';
import { locateSpell, spellsOf } from '../../../../state/SpellsAndAbilitiesManager';

/** A row on the card: the Dungeon Master's Legendary and Resistance, then the ways a spell is used. */
type RowName = 'legendaryAction' | 'legendaryResistance' | UsedAs;

const ROW_LABEL: Record<RowName, string> = {
  legendaryAction: 'Legendary',
  legendaryResistance: 'Resistance',
  ...USED_AS,
};

function Row({ name, children }: { name: RowName; children: ReactNode }) {
  return (
    <div role="group" aria-label={ROW_LABEL[name]} className="spell-row">
      <div className="spell-row--label">
        <span aria-hidden="true">{ROW_LABEL[name]}</span>
      </div>
      <div className="spell-row--body">{children}</div>
    </div>
  );
}

/**
 * The card's rows (#166, #169): Legendary and Resistance in one purple block
 * for the Dungeon Master, then Slots, Limited and At will. A pill's name uses
 * the spell or takes the action; its ⓘ, or an at will spell's name, opens its
 * details. Dots, diamonds, crowns and shields use and restore. What they hold
 * is added from the toolbar's Spells & Abilities dialog (#221). Using one that
 * uses a Reaction, during another Creature's turn, marks the Reaction (#224).
 */
export default function SpellRows({
  creature,
  edits,
  showLegendary = false,
  cue,
  disabled = false,
  active = false,
  onLine,
}: {
  creature: DisplayedCreature;
  /** Absent where the rows can't be changed. */
  edits?: SpellEdits;
  /** The Dungeon Master's card: Legendary Actions and Resistance are theirs alone. */
  showLegendary?: boolean;
  /** Its Legendary Action cue, during another Creature's turn: whose, and Skip. */
  cue?: { turnOf: string; onSkip: () => void };
  /** Greyed out, with why: a Controller's card while the Dungeon Master is away. */
  disabled?: string | false;
  /** It is this Creature's turn: a Reaction spell used now marks nothing. */
  active?: boolean;
  onLine: (line: SpellLineText | null) => void;
}) {
  const { id: creatureId, name, totalSpellSlots, usedSpellSlots } = creature;
  const entries = creature.spellsAndAbilities ?? [];
  const { slotLevels, unlevelled, limited, atWill, legendary, resistance } = spellRows(creature);
  const { openSpellId, previewing, close, anchorRef, detailsButton, keepPreview, leavePreview } =
    useSpellPreview();

  const legendaryActionsShown = showLegendary && legendary.actions.length > 0;
  const resistanceShown = showLegendary && !!resistance;
  const slotsShown = slotLevels.length + unlevelled.length > 0;
  const anyShown =
    legendaryActionsShown ||
    resistanceShown ||
    slotsShown ||
    limited.length > 0 ||
    atWill.length > 0;
  if (!anyShown && openSpellId === null) return null;

  const spending = edits && spellSpending({ creature, edits, active, onLine });
  const pipProps = { disabled, onTap: spending?.tapPip };
  const pillProps = { live: !!edits && !disabled, disabled, detailsButton };
  const slotsSpent = (level: SpellLevel) =>
    (usedSpellSlots?.[level] ?? 0) >= (totalSpellSlots?.[level] ?? 0);

  const details = openSpellId === null ? null : locateSpell(entries, openSpellId);

  return (
    <div role="group" aria-label={`${name} spells`} className="spell-rows">
      {(legendaryActionsShown || resistanceShown) && (
        <div className={`spell-legendary${cue ? ' spell-legendary__cued' : ''}`}>
          {cue && <LegendaryCuePrompt {...cue} />}
          {legendaryActionsShown && (
            <Row name="legendaryAction">
              {legendary.pool && <Pips pips={legendary.pool} {...pipProps} />}
              {legendary.actions.map((action) => (
                <LegendaryActionPill
                  key={action.id}
                  action={action}
                  spell={locateSpell(entries, action.id)?.spell}
                  pool={legendary.pool}
                  onTake={() => legendary.pool && spending?.takeAction(action, legendary.pool)}
                  {...pillProps}
                />
              ))}
            </Row>
          )}
          {resistanceShown && (
            <Row name="legendaryResistance">
              <Pips pips={resistance} {...pipProps} />
            </Row>
          )}
        </div>
      )}
      {slotsShown && (
        <Row name="slots">
          {slotLevels.map(({ pips, spells }) => (
            <div className="spell-level" key={pips.key}>
              <span className="spell-level--label" aria-hidden={edits ? true : undefined}>
                {pips.label}
              </span>
              <Pips pips={pips} {...pipProps} />
              {spells.map((spell) => (
                <SpellPill
                  key={spell.id}
                  spell={spell}
                  expended={slotsSpent(pips.key)}
                  onUse={() => spending?.spendSlot(pips.key, spell)}
                  {...pillProps}
                />
              ))}
            </div>
          ))}
          {unlevelled.length > 0 && (
            <div className="spell-level spell-level__none">
              {unlevelled.map((spell) => (
                <DetailsPill key={spell.id} spell={spell} detailsButton={detailsButton} />
              ))}
            </div>
          )}
        </Row>
      )}
      {limited.length > 0 && (
        <Row name="limitedUse">
          {limited.map(({ entry, pips }) => (
            <div className="spell-limited" key={entry.id}>
              {spellsOf(entry).map((spell) => (
                <SpellPill
                  key={spell.id}
                  spell={spell}
                  expended={entry.used >= entry.total}
                  onUse={() => spending?.spendLimitedUse(entry, spell)}
                  {...pillProps}
                />
              ))}
              <span className="spell-limited--limit">{limitLabel(entry.limit, entry.total)}</span>
              <Pips pips={pips} {...pipProps} />
            </div>
          ))}
        </Row>
      )}
      {atWill.length > 0 && (
        <Row name="atWill">
          {atWill.map((spell) => (
            <DetailsPill key={spell.id} spell={spell} muted detailsButton={detailsButton} />
          ))}
        </Row>
      )}
      {details && (
        <SpellPopover
          key={details.spell.id}
          title={details.spell.name}
          anchorRef={anchorRef}
          onClose={close}
          preview={previewing}
          onPointerEnter={keepPreview}
          onPointerLeave={leavePreview}
        >
          <SpellDetails
            inEntry={details}
            disabled={disabled}
            onChange={
              edits &&
              ((change) => {
                edits.changeSpell(creatureId, details.spell.id, change);
                close();
              })
            }
            onChangeLegendary={
              edits &&
              ((change) => {
                edits.changeLegendaryAction(creatureId, details.spell.id, change);
                close();
              })
            }
            onRemove={
              edits &&
              (() => {
                const { spell } = details;
                edits.removeSpell(creatureId, spell.id);
                onLine({
                  text: `Removed ${spell.name}`,
                  undo: () => edits.undoRemoval(creatureId, spell.id),
                  focus: true,
                });
                close();
              })
            }
          />
        </SpellPopover>
      )}
    </div>
  );
}
