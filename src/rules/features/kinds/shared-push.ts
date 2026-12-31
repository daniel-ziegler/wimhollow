// A push moves an enemy less, the further others have just pushed it. So a group together kicks a light one hardly further around than one person alone, and whoever plays alone feels no difference.
// What gathers or scatters enemies on purpose (`drag`, see DRAG in imps.ts) always works in full and doesn't count, and neither does the last blow.
// The browser of whoever hits works out the same, because it shows the throw before the server's word is here (thrown.ts). So both sides use this file.

/** on: false is the game as it was, to compare in the combat lab (/?test=busy-fight, `&kicks=full`). room: so many tiles by others halve the next push. forgets: a push counts less and less until it is so long ago, in milliseconds. least: every hit still moves it by this part, so that people see that they hit. */
export const SHARED = { on: true, room: 0.8, forgets: 3000, least: 0.15 };
export const setShared = (on: boolean) => { SHARED.on = on; };

/** One push lately. by: whose. tiles: how far it really went. */
export interface Push { readonly by: number; readonly tiles: number; readonly at: number }

/** Which part of a push by this person is left. */
export function pushLeft(pushes: readonly Push[] | undefined, by: number, now: number): number {
  if (!SHARED.on || !pushes) return 1;
  let others = 0;
  for (const p of pushes) if (p.by !== by) others += p.tiles * Math.max(0, 1 - (now - p.at) / SHARED.forgets);
  return Math.max(SHARED.least, 1 / (1 + others / SHARED.room));
}
/** The list with this push on it, and without those that no longer count. */
export const pushedBy = (pushes: readonly Push[] | undefined, by: number, tiles: number, now: number): Push[] => [...(pushes ?? []).filter(p => now - p.at < SHARED.forgets), { by, tiles, at: now }];
