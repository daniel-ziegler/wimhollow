// The small ruins of every area (rules/small-ruins.ts). Their stones stop people by themselves, see `Land`, and views.ts and chopping.ts keep trees away. This only makes their ground free, once: tall grass, and whatever lay or grew there to pick up.
// Reading one changes nothing, so only the browser knows about it: client/ui/features/small-ruins.ts.
import { smallRuinsOn } from '../small-ruins';
import type { Feature } from './feature';
import { fromMiddle } from './cairns';

/** Raise this when one stands elsewhere or gets wider, and every world makes room again. */
const ROOM = 1;
const NOTE = 'small-ruins:room';
/** What goes. Whatever people put there themselves stays where it is. */
const isWild = (kind: string) => kind === 'pickup' || kind === 'ore_rock' || kind === 'rare_tree' || kind === 'hideaway' || kind.startsWith('wild_');

export const smallRuins: Feature = {
  open(adventure) {
    const ruins = smallRuinsOn(adventure.land.map);
    if (!ruins.length || adventure.recall(NOTE) === ROOM) return;
    adventure.remember(NOTE, ROOM);
    for (const thing of [...adventure.things.values()]) if (isWild(thing.kind) && ruins.some(({ x, z, wide, deep }) => { const { across, down } = fromMiddle(thing, x, z); return Math.abs(across) < wide + 0.5 && Math.abs(down) < deep + 0.5; })) adventure.remove(thing);
    // Each call clears three tiles by three. Up on the mountain nothing has to go.
    for (const { x, z, wide, deep } of ruins) if (x > 0 && z > 0) for (let a = -wide + 1; a < wide; a += 1.2) for (let d = -deep + 1; d < deep; d += 1.2) { const c = 0.7431, s = 0.6691; adventure.clearGround(x + a * c + d * s, z - a * s + d * c); }
  },
};
