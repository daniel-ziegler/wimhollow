// A note as text for the clipboard, for whoever can't send it: on a test copy without a family code the server takes nothing (docs/notes.md).
const COPIED = 'wimhollow-copied', KEEPS_MS = 2 * 60 * 60_000, MOST = 10;
interface Copied { at: number; text: string }

const plain = (value: unknown) => typeof value === 'string' ? value : JSON.stringify(value);
/** What someone wrote, then what Claude needs to find the same moment again. Settings that are as in the game are left out. */
export function noteWords(words: string, about: Record<string, unknown>, link: string): string {
  const { setup, build, worn, test, was, errors } = about, lines: [string, unknown][] = [['Opens the same', link], ['Version', build]];
  if (!setup) lines.push(['Wearing', worn]);
  for (const [name, value] of Object.entries((setup ?? {}) as Record<string, unknown>)) if (name !== 'link') lines.push([name, value]);
  lines.push(['About', (test as { title?: string } | undefined)?.title], ['Goes on from', was], ['Errors', errors]);
  return [words, ...lines.filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== 'as in the game' && !['[]', '{}'].includes(JSON.stringify(value))).map(([name, value]) => `- ${name}: ${plain(value)}`)].join('\n');
}
/** Keeps it with those of the last two hours and hands them all back, each under its number and time. */
export function rememberCopied(text: string): string[] {
  let all: Copied[] = [];
  try { all = JSON.parse(localStorage.getItem(COPIED) ?? '[]') as Copied[]; } catch { /* private browsing */ }
  const now = Date.now();
  all = [...all.filter(c => now - c.at < KEEPS_MS), { at: now, text }].slice(-MOST);
  try { localStorage.setItem(COPIED, JSON.stringify(all)); } catch { /* private browsing */ }
  return all.map(c => `Note from the game, ${new Date(c.at).toLocaleTimeString()}\n${c.text}`);
}
