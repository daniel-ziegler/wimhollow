// Which shrines still work for someone. Each works once, and when they have used all that stand in the world, all of them work again. So no level ever lacks a shrine, however many levels or shrines there are.
// `used` is what is saved for each person: one name for every level, and never the same twice. The second time at forest1 is "forest1#2".

const timesAt = (used: Iterable<string>, name: string): number => { let times = 0; for (const u of used) if (u === name || u.startsWith(`${name}#`)) times++; return times; };
/** Whether someone has to go to the others first. standing: the names of all shrines in the world. */
export function isSpent(used: ReadonlySet<string> | readonly string[], standing: readonly string[], name: string): boolean {
  const here = timesAt(used, name);
  return here > 0 && standing.some(other => timesAt(used, other) < here);
}
/** What to add to `used` when they level up there. */
export const nextUse = (used: readonly string[], name: string): string => { const times = timesAt(used, name); return times ? `${name}#${times + 1}` : name; };
