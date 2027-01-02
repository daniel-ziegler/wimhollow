// What this browser remembers of somebody's first times: hints they have seen, words explained to them, items they had, goals they know.
// A new world is new in this too, or the beginning would be shorter and stranger the second time, as if the world hadn't been reset.
// Settings, names, saves and notes stay. A new first time gets a line here.

const FIRSTS: ReadonlySet<string> = new Set([
  ...['walks', 'goals-seen', 'goals-none', 'called', 'ever-had', 'new-patches', 'new-pocket', 'seed-bag', 'peeked', 'explained', 'tear-a-tentacle', 'tore-a-net', 'jammed-her', 'met-shadow'].map(name => `wimhollow-${name}`),
  'mining-learned', 'chopping-learned', 'filling-learned',
]);
const isFirst = (key: string) => FIRSTS.has(key) || key.startsWith('wimhollow-led-') || key.startsWith('hint-');

const heard: (() => void)[] = [];
/** Whoever keeps a first time in a variable too forgets it here, so that a page which runs already can begin a new world without loading again. */
export const onForget = (then: () => void) => { heard.push(then); };

/** Before a page opens a world that is new to somebody. Says whether there was anything. */
export function forgetFirsts(): boolean {
  try {
    const all = Object.keys(localStorage).filter(isFirst);
    for (const key of all) localStorage.removeItem(key);
    return all.length > 0;
  } catch { return false; /* private browsing */ } finally { for (const then of heard) then(); }
}
