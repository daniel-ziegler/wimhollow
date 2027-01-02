// On trial, only in the lab (`&ladders=supporter`, client/alone.ts): three clear paths through the first patches, in place of the three long rows of patch-ways.ts.
// Each level offers the next step of each path, so there are never more than three cards. People take one of them, and may mix. Every step does one thing that people see in a fight and one line can say, and none of them is an element: those come later.
// Four patches mean something simpler here than in the game, where they rest until after the alpha. So `useLadders` is only for worlds that run in one page: it changes what they do for that whole page.
import type { ItemId } from './items';
import type { Role } from './first-role';

export const PATHS: readonly Role[] = ['supporter', 'fighter', 'protector'];
export interface Step { readonly patch: ItemId; /** What it does, in a few words. */ readonly says: string }
/** From the first step to the last. */
export const LADDERS: { readonly [R in Role]: readonly Step[] } = {
  supporter: [
    { patch: 'healing_patch', says: 'Your Finisher (your weapon’s last, big hit) sends a light that heals whoever is hurt most' },
    { patch: 'candle', says: 'Whoever you heal takes 10% less damage, once for each thing that heals them' },
    { patch: 'garden_gnome', says: 'Your Finisher on a friend gives them a plate that softens one hit' },
    { patch: 'honey_drop', says: 'A quarter of what it touches jumps on to the next one: heals and hits' },
  ],
  fighter: [
    { patch: 'quick_feather', says: 'Your weapon in front of it gets faster, and more so for each thing that it weakens on its other sides' },
    { patch: 'firecracker', says: 'Your Finisher (your weapon’s last, big hit) bursts around you' },
    { patch: 'mosquito', says: 'Your hits heal you' },
    { patch: 'lucky_penny', says: 'Some of your hits do double damage' },
  ],
  protector: [
    { patch: 'turtle', says: 'Each Finisher (your weapon’s last, big hit) gives you a plate that softens the next hit you take' },
    { patch: 'cloth_heart', says: 'More health, and more again beside other hearts' },
    { patch: 'red_kerchief', says: 'After your dash, Finisher or Shift you take less damage: whichever it touches' },
    { patch: 'hedgehog', says: 'Each hit you take bursts around you' },
  ],
};
export const LADDER = { on: false };

/** The next step of each path for someone who has these. */
export const nextSteps = (has: (patch: ItemId) => boolean): { path: Role; patch: ItemId; nth: number }[] =>
  PATHS.flatMap(path => { const nth = LADDERS[path].findIndex(s => !has(s.patch)); return nth < 0 ? [] : [{ path, patch: LADDERS[path][nth]!.patch, nth }]; });

/** Call it before anything asks what a patch does. It can't be taken back on that page. */
export function useLadders() {
  if (LADDER.on) return;
  LADDER.on = true;
}
