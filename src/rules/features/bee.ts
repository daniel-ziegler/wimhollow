// The bee of Honey-Glazed Carrots, in worlds with gear. It follows whoever ate them, and flies to every planter nearby where something grows, which makes that grow ahead a little.
// Each planter only once a day, so that walking around it does nothing more. That moment is saved with the planter.
import type { Adventure, Note } from '../adventure';
import { bedOf, cropOf, isRipe } from '../crops';
import { ROUND_MS } from '../daytime';
import { round } from '../numbers';
import type { Thing } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { hurry } from './farming';
import { fedOf } from './fed';

/** ahead: this part of its whole growing time. again: how long until a bee helps the same planter again. flies: there or back, and stays: at the planter. Distances in tiles, times in milliseconds. A first guess, all of it. */
export const BEE = { ahead: 0.15, reach: 3.5, again: ROUND_MS, flies: 450, stays: 900 } as const;
/** It flies to a planter, or to the middle of what it helps in a garden plot. */
export interface BeeNews { by: number; x: number; z: number }

/** When the bee of a person is free again. */
const busy = new WeakMap<Player, number>();
const wants = (planter: Thing, now: number) => cropOf(planter) !== null && !isRipe(planter) && !(Number(planter.state.bee) > now);

export const bee: Feature = {
  gear: true,
  step(adventure: Adventure) {
    const { now } = adventure;
    for (const player of adventure.players.values()) {
      if (!fedOf(player).bee || isDown(adventure, player) || (busy.get(player) ?? 0) > now) continue;
      const far = (t: Thing) => Math.hypot(t.x - player.x, t.z - player.z);
      const [to] = adventure.thingsOf('planter').filter(t => far(t) <= BEE.reach && wants(t, now)).sort((a, b) => far(a) - far(b));
      // It needn't look more often than a few times a second.
      if (!to) { busy.set(player, now + 250); continue; }
      const helped = bedOf(adventure.things.values(), to).filter(t => wants(t, now)), middle = (of: 'x' | 'z') => round(helped.reduce((sum, t) => sum + t[of], 0) / helped.length);
      for (const one of helped) hurry(adventure, one, BEE.ahead, { bee: now + BEE.again });
      busy.set(player, now + BEE.flies * 2 + BEE.stays);
      adventure.news('bee', { by: player.id, x: middle('x'), z: middle('z') } satisfies BeeNews as unknown as Note);
    }
  },
};
