// Whether the page stopped answering the last time it had this address, so that a page for trying things doesn't start again with the slider that froze it.
import { realTime } from './pace';
import { kept } from './ui/pane';

const NAME = 'was-alive', BEATS_MS = 1000, STALE_MS = 4000;
/** Without where somebody stood, which changes when a new version loads. */
const here = () => { const to = new URL(location.href); to.searchParams.delete('at'); return to.search; };

/** Call it once, at the start. True if this very address was open in a page that stopped without being closed, hidden or left. */
export function frozeBefore(): boolean {
  const last = kept.read<{ at: number; link: string }>(NAME), froze = !!last && last.link === here() && realTime() - last.at > STALE_MS;
  const beat = () => { if (!document.hidden) kept.write(NAME, { at: realTime(), link: here() }); }, rest = () => kept.write(NAME, null);
  beat(); window.setInterval(beat, BEATS_MS);
  addEventListener('pagehide', rest); document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); else beat(); });
  return froze;
}
