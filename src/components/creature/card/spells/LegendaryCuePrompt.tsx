/** Asks for a Legendary Action as another Creature's turn ends. */
export default function LegendaryCuePrompt({
  turnOf,
  onSkip,
}: {
  /** Whose turn is ending. */
  turnOf: string;
  onSkip: () => void;
}) {
  const skip = (button: HTMLElement) => {
    const block = button.closest('.spell-legendary');
    const card = button.closest('.creature-wrapper');
    onSkip();
    // Skip goes with the cue: the focus goes to the first Legendary
    // Action, or else the card's Spells & Abilities button.
    requestAnimationFrame(() => {
      const target =
        block?.querySelector<HTMLElement>('.spell-pill--use') ??
        card?.querySelector<HTMLElement>('[data-tool="spells"]');
      target?.focus();
    });
  };

  return (
    <div className="spell-legendary--cue" role="group" aria-label="Legendary Action cue">
      <span>When {turnOf}&rsquo;s turn ends: Legendary Action?</span>
      <button
        type="button"
        className="spell-legendary--skip"
        onClick={(e) => skip(e.currentTarget)}
      >
        Skip
      </button>
    </div>
  );
}
