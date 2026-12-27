// Asks Claude from the page itself, on pages made for trying that are opened as a Claude artifact. It counts against the usage of whoever looks at it.
// Everywhere else the server asks (server/claude.ts), and without either the characters say their written words.
import type { Think } from '../rules/talks';

type Ask = (input: string, how: object) => Promise<{ text: string }>;

/** The page around this one may take a moment to offer it. */
async function find(): Promise<Ask | null> {
  for (let i = 0; i < 20 && !window.claude?.use; i++) await new Promise(r => setTimeout(r, 250));
  try { return (await window.claude?.use?.('sample') ?? null) as Ask | null; } catch { return null; }
}
export function thinkHere(): Think {
  const finding = find();
  return ({ kind, prompt }, done) => {
    void finding.then(ask => ask?.(prompt, { cache: false, ...(kind === 'sort' && { modelTier: 'quick' }) })).then(a => a?.text ?? null, () => null).then(done);
  };
}
