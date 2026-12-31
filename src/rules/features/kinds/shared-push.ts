// A push moves an enemy less, the further others have just pushed it. So a group together kicks a light one hardly further around than one person alone, and whoever plays alone feels no difference.
// The Whirligill flies furthest, so for it your own hits count too when they come really quickly one after another (`QUICK`). A single hit, and the blows of a slower weapon, still throw it as far as ever.
// What gathers or scatters enemies on purpose (`drag`, see DRAG in imps.ts) always works in full and doesn't count, and neither does the last blow.
// The browser of whoever hits works out the same, because it shows the throw before the server's word is here (thrown.ts). So both sides use this file.

/** on: false is the game as it was, to compare in the combat lab (/?test=busy-fight, `&kicks=full`). room: so many tiles by others halve the next push. forgets: a push counts less and less until it is so long ago, in milliseconds. least: every hit still moves it by this part, so that people see that they hit. */
export const SHARED = { on: true, room: 0.8, forgets: 3000, least: 0.15 };
export const setShared = (on: boolean) => { SHARED.on = on; };

/** Your own hits in quick succession on a kind that is `thrown`. each: how much a further one takes off the next throw. rests: after so many milliseconds one hit is forgotten. free: so many in a row cost nothing. most: so many count at most, so that the full throw is back soon after the last. keeps: a shorter throw takes less time as well, but never less than this part. In the lab: `&kicks=full` turns this off as well. */
export const QUICK = { each: 1, rests: 420, free: 1.2, most: 3.5, keeps: 0.35 };

/** One push lately. by: whose. tiles: how far it really went. */
export interface Push { readonly by: number; readonly tiles: number; readonly at: number }

/** How many quick hits of this person it still feels, from 0. */
function felt(pushes: readonly Push[], by: number, now: number): number {
  let many = 0, last = now;
  for (const p of pushes) if (p.by === by) { many = Math.min(QUICK.most, Math.max(0, many - Math.max(0, p.at - last) / QUICK.rests) + 1); last = p.at; }
  return Math.max(0, many - (now - last) / QUICK.rests);
}
/** Which part of a push by this person is left. quick: their own quick hits count too. */
export function pushLeft(pushes: readonly Push[] | undefined, by: number, now: number, quick = false): number {
  if (!SHARED.on || !pushes) return 1;
  let others = 0;
  for (const p of pushes) if (p.by !== by) others += p.tiles * Math.max(0, 1 - (now - p.at) / SHARED.forgets);
  return Math.max(SHARED.least, 1 / (1 + others / SHARED.room + (quick ? QUICK.each * Math.max(0, felt(pushes, by, now) - QUICK.free) : 0)));
}
/** What is left of a throw: shorter, and over as much sooner, so that small shoves in a row don't keep it in the air, where it can't hurt anybody. */
export const shorter = <T extends { readonly tiles: number; readonly ms: number }>(goes: T, left: number): T => ({ ...goes, tiles: goes.tiles * left, ms: Math.round(goes.ms * (QUICK.keeps + (1 - QUICK.keeps) * left)) });
/** The list with this push on it, and without those that no longer count. */
export const pushedBy = (pushes: readonly Push[] | undefined, by: number, tiles: number, now: number): Push[] => [...(pushes ?? []).filter(p => now - p.at < SHARED.forgets), { by, tiles, at: now }];
