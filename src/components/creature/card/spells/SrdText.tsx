import { markdownBlocks } from '../../../../display/markdown';
import type { SpellText } from '../../../../srd';
import type { SpellLookup } from './useSpellLookup';

function Markdown({ text }: { text: string }) {
  return markdownBlocks(text).map((block, i) =>
    block.kind === 'paragraph' ? (
      // The SRD's text doesn't change while it is shown: its order is its key.
      <p key={i}>{block.text}</p>
    ) : (
      <div className="srd-text--table" key={i}>
        <table>
          <thead>
            <tr>
              {block.header.map((cell, j) => (
                <th key={j} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, j) => (
              <tr key={j}>
                {row.map((cell, k) => (
                  <td key={k}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ),
  );
}

/** How it is cast: "Evocation · Action · 150 feet · V, S, M (…) · Instantaneous". */
function casting({ school, ritual, castingTime, range, components, duration }: SpellText) {
  const time = castingTime && ritual ? `${castingTime} or Ritual` : castingTime;
  return [school, time, range, components, duration].filter(Boolean).join(' · ');
}

/** The SRD's part of a spell's or ability's details: what it does, from this device's lookup. */
export default function SrdText({ found }: { found: SpellLookup }) {
  if (found.status === 'none') return null;
  const { ability, text } = found.value ?? {};
  return (
    <section className="srd-text" aria-label="From the SRD" aria-busy={found.status === 'loading'}>
      {found.status === 'loading' && <p className="srd-text--quiet">Looking up the SRD text…</p>}
      {found.status === 'unavailable' && (
        <p className="srd-text--quiet">The SRD text is unavailable.</p>
      )}
      {ability && <Markdown text={ability} />}
      {text && (
        <>
          <p className="srd-text--casting">{casting(text)}</p>
          <Markdown text={text.description} />
          {text.higherLevel && (
            <>
              <h4>Using a Higher-Level Spell Slot</h4>
              <Markdown text={text.higherLevel} />
            </>
          )}
        </>
      )}
    </section>
  );
}
