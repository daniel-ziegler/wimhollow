// On trial, only in the lab (`&ladders=supporter`, client/alone.ts): three clear paths through the first patches, in place of the three long rows of patch-ways.ts.
// Each level offers the next step of each path, so there are never more than three cards. People take one of them, and may mix. Every step does one thing that one line can say, and none of them is an element: those come later.
// Four patches mean something simpler here than in the game, where they rest until after the alpha. So `useLadders` is only for worlds that run in one page: it changes what they do for that whole page.
import type { ItemId } from './items';
import { PIECES, type PieceInfo } from './patchwork';
import type { Role } from './first-role';

export const PATHS: readonly Role[] = ['supporter', 'fighter', 'protector'];
export interface Step { readonly patch: ItemId; /** What it does, in a few words. */ readonly says: string }
/** From the first step to the last. */
export const LADDERS: { readonly [R in Role]: readonly Step[] } = {
  supporter: [
    { patch: 'healing_patch', says: 'Your Finishers send a light that heals whoever is hurt most' },
    { patch: 'garden_gnome', says: 'You and friends near you take less damage' },
    { patch: 'candle', says: 'You and friends near you hit harder' },
    { patch: 'bird_bath', says: 'Hits heal you and friends near you' },
  ],
  fighter: [
    { patch: 'ladybird', says: 'You hit harder' },
    { patch: 'quick_feather', says: 'You hit faster' },
    { patch: 'mosquito', says: 'Your hits heal you' },
    { patch: 'lucky_penny', says: 'Some of your hits do double damage' },
  ],
  protector: [
    { patch: 'bluebell', says: 'You take less damage' },
    { patch: 'cloth_heart', says: 'You have more health' },
    { patch: 'acorn_rattle', says: 'Enemies go for you, not your friends' },
    { patch: 'turtle', says: 'Your Finishers soften the next hit you take' },
  ],
};
/** What each of a supporter's four gives them and every friend within `tiles`. Of two supporters the better one counts. heals: a second, in a fight. */
export const NEAR = { tiles: 6, heals: 1, guards: 0.08, stronger: 0.1, steals: 0.05 } as const;
export const LADDER = { on: false };

/** The next step of each path for someone who has these. */
export const nextSteps = (has: (patch: ItemId) => boolean): { path: Role; patch: ItemId; nth: number }[] =>
  PATHS.flatMap(path => { const nth = LADDERS[path].findIndex(s => !has(s.patch)); return nth < 0 ? [] : [{ path, patch: LADDERS[path][nth]!.patch, nth }]; });

/** Call it before anything asks what a patch does. It can't be taken back on that page. */
export function useLadders() {
  if (LADDER.on) return;
  LADDER.on = true;
  const all = PIECES as { [I in ItemId]?: PieceInfo }, { guards: _, ...plain } = PIECES.bluebell!;
  all.honey_drop = { ...plain, near: { heals: NEAR.heals } };
  all.garden_gnome = { ...plain, near: { guards: NEAR.guards } };
  all.candle = { ...plain, near: { stronger: NEAR.stronger } };
  all.bird_bath = { ...plain, near: { steals: NEAR.steals } };
}
