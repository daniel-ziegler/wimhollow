// What was merged lately, worked out from the history while the page is built, so that nobody has to write it down: who made it, which thing to try it belongs to, and on which page a player can notice it.
// The pages for trying things (client/ui/to-try.ts) show it. docs/guide/test-links.md says how it is meant.
import { execFileSync } from 'node:child_process';

export type TryPage = 'feel' | 'craft';
export interface Merged {
  /** The pull request. */
  n: number; title: string; by: string; /** When, in milliseconds. */ at: number;
  /** The things to try that it brought or changed itself. */ brings: string[]; /** Those of them that are new, or worth another look: their round went up. */ raises: string[];
  /** The one it goes on with, because the same Claude made that before. */ betters: string | null;
  /** Where a player can notice it. */ pages: TryPage[];
}
/** People go by the name they have in the project where that is in this repository anyway, and otherwise by the one on GitHub. */
const NAMES: Readonly<Record<string, string>> = { tziegler7: 'Tobias', 'rziegler-star': 'Becca', 'Daniel Ziegler': 'Daniel' };
/** Further back only to know what a merge goes on with. */ const LOOKS_BACK = 100, DEEPER = 120, TELLS = 45, /** So many of its files have to be about a page, or it only brushed past. */ SHARE = 0.34, LISTS: Record<TryPage, string> = { feel: 'src/client/fresh.ts', craft: 'src/client/fresh-craft.ts' };
/** Files by which a change belongs to a page. What only tests, guides or the pages for trying do is nothing that a player can notice. */
const ABOUT: Record<TryPage, RegExp> = {
  feel: /^src\/(client\/(pack|fight|swing|view\/(wind|moves|gear|flames|fire|figures))|(rules|client\/view|client\/ui)\/features\/(combat|spear|bow|greatsword|storm|cloud|twirl|tiers|between|elements|offhands|shield|guard|healing|fireball|kinds|bosses|toad|imps?\b|cub|hive|totter|whirl|swing|grudges|glow|patchwork|damage|abilities|figures|hit)|rules\/(patchwork|combat))/,
  craft: /^src\/(client\/(mining|chopping)|(rules|client\/view|client\/ui)\/features\/(mining|chopping|farming|wild-crops|crops|crafting|cooking|storage|gathering|plants|placing|yard)|rules\/(mining|chopping|crops|cooking|dishes|recipes|craft-yard)|client\/view\/(planter|crops)|client\/ui\/chest-window)/,
};
const TRYING = /-try\.(ts|css)$|craft-knobs|swing-knobs|fresh(-craft)?\.ts$|\.test\.ts$|^(docs|tests|scripts)\//;
const QUIET = /^(tests?\b|docs?\b|guide\b|revert\b|remove an? unused|fix (the )?(types|build|tests?)\b)|\bis answered$|\bfull check\b/i;

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 });

/** The newest first. Empty where there is no history to look in. */
export function mergedLately(): Merged[] {
  let log = '';
  // Cloudflare copies only the last commit. Without the rest the list just has fewer lines, so nothing here may stop a build.
  try { if (git('rev-parse', '--is-shallow-repository').trim() === 'true') execFileSync('git', ['fetch', '-q', '--no-tags', `--deepen=${DEEPER}`, 'origin', git('rev-parse', 'HEAD').trim()], { stdio: 'ignore', timeout: 40_000 }); } catch { /* fewer lines */ }
  // The lab takes prototype in with joins of its own, so what was merged isn't on its first line of commits. Only what a merge is called tells.
  try { log = git('log', `-${LOOKS_BACK}`, '--extended-regexp', '--grep=^Merge pull request #[0-9]+ from |\\(#[0-9]+\\)$', '--format=%H%x1f%an%x1f%ct%x1f%s%x1f%b%x1e'); } catch { return []; }
  // Asked for all of them at once, because each question to git takes about 40 milliseconds: by the commit, its files and what it changed in the lists.
  const hashes = [...log.matchAll(/(?:^|\x1e\s*)([0-9a-f]{40})\x1f/g)].map(m => m[1]!), empty = new Map<string, string>();
  const against = (...how: string[]) => { try { return new Map(git('show', '--diff-merges=first-parent', '--format=%x1e%H', ...how.slice(0, 1), ...hashes, '--', ...how.slice(1)).split('\x1e').map(one => [one.slice(0, 40), one.slice(41)] as const)); } catch { return null; } };
  const names = hashes.length ? against('--name-only') : empty, changed = hashes.length ? against('-U0', ...Object.values(LISTS)) : empty;
  const found: Merged[] = [], /** What each Claude, by its session, brought last. */ last = new Map<string, string>();
  for (const commit of log.split('\x1e').map(c => c.trim()).filter(Boolean).reverse()) {
    const [hash = '', author = '', when = '', subject = '', body = ''] = commit.split('\x1f');
    const squashed = /^(.+?)\s*\(#(\d+)\)$/.exec(subject), merge = /^Merge pull request #(\d+) from (\S+)/.exec(subject);
    if (!squashed && !merge) continue;
    const n = Number(squashed?.[2] ?? merge![1]);
    if (found.some(m => m.n === n)) continue;
    try {
      const title = squashed ? squashed[1]! : body.split('\n')[0]!.trim(), files = (names?.get(hash) ?? git('diff', '--name-only', `${hash}^1`, hash)).split('\n').filter(f => f && !TRYING.test(f));
      const lists = changed ? changed.get(hash) ?? '' : git('diff', '-U0', `${hash}^1`, hash, '--', ...Object.values(LISTS)), rounds = (sign: string) => new Map([...lists.matchAll(new RegExp(`^\\${sign}\\s*\\{ id: '([\\w-]+)'.*`, 'gm'))].map(m => [m[1]!, Number(/, round: (\d+)/.exec(m[0])?.[1] ?? 0)] as const));
      const had = rounds('-'), raises = [...rounds('+')].filter(([id, round]) => round > (had.get(id) ?? -1)).map(([id]) => id);
      const brings = [...lists.matchAll(/^\+\s*\{ id: '([\w-]+)'(?!.*old: true)/gm)].map(m => m[1]!);
      // A squash has the session in its own words, and a merge in those of its commits.
      const session = /Claude-Session: (\S+)/.exec(merge ? git('log', '--no-merges', '--format=%b', `${hash}^1..${hash}`) : body)?.[1] ?? merge?.[2] ?? '';
      const pages = QUIET.test(title) ? [] : (Object.keys(ABOUT) as TryPage[]).filter(page => files.length > 0 && files.filter(f => ABOUT[page].test(f)).length / files.length >= SHARE);
      found.push({ n, title: title.replace(/\[(skip ci|ci skip)\]/gi, '').trim(), by: NAMES[author] ?? author, at: Number(when) * 1000, brings, raises, betters: brings.length || !pages.length ? null : last.get(session) ?? null, pages });
      if (brings.length && session) last.set(session, brings[0]!);
    } catch { /* Its beginning isn't in the history that this build has. */ }
  }
  return found.reverse().slice(0, TELLS);
}
