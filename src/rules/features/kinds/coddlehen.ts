// The Coddlehen, the Mountain's supporter: a plump snow hen who mothers everyone. She puts her most hurt friend into an egg of ice, and sits it out from afar. Whoever hatches
// is mended, strong and quick, and the ground around the egg freezes. Whoever is broken out of the egg before that is dazed for a good while. In between she throws snowballs.
import { coddle, eggsOf, friendsOf, healthLeft, mayCoddle, TEND, throwBall } from '../tending';
import type { Kind } from './kind';
import { tierOf, type TierId } from './ranks';
import { cast, keepsBack, rests, SHY_KIND } from './shy';

/** Distances are in tiles, times in milliseconds. */
export const CODDLEHEN = {
  hp: 34, speed: 2.8,
  /** She fluffs herself up for `swells`, for a friend this near who has lost at least a part of its health: `hurt` is how much it may have left. */
  swells: 750, friends: 9, hurt: 0.75, again: 11000,
  /** How many eggs she has at once. */
  eggs: { grunt: 1, scrapper: 1, veteran: 1, elite: 2, master: 2, champion: 2 } satisfies Record<TierId, number>,
  /** Her snowball. */
  wind: 650, far: 8, balls: 3200, rests: 500,
};

export const CODDLEHEN_KIND: Kind = {
  ...SHY_KIND, one: 'Coddlehen', many: 'Coddlehens', some: 'A Coddlehen', hp: CODDLEHEN.hp, speed: CODDLEHEN.speed, target: 0.65, radius: 0.4,
  think(imp, step) {
    const { memory } = imp, { adventure, t, who, set, slow, turn, to, far, sees, may, blow, reach, haste } = step, { now } = adventure;
    switch (imp.state) {
      case 'chase': {
        if (!who) return false;
        const cares = friendsOf(adventure, imp, CODDLEHEN.friends * reach).filter(o => mayCoddle(o) && healthLeft(adventure, o) < CODDLEHEN.hurt);
        if (t > 200 && now >= (memory.ready ?? 0) && cares.length && eggsOf(adventure, imp) < CODDLEHEN.eggs[tierOf(imp.rank)]) {
          memory.ready = now + CODDLEHEN.again / haste;
          cast(imp, 'swell', set);
          return true;
        }
        if (keepsBack(imp, who, step, true)) return true;
        if (far(who) > CODDLEHEN.far || !sees(who)) return false;
        slow(10); turn(to(who), 8);
        if (t > 300 && now >= (memory.ball ?? 0) && may(who)) { imp.dir = to(who); cast(imp, 'wind', set); }
        return true;
      }
      case 'swell': {
        slow(12);
        const most = CODDLEHEN.eggs[tierOf(imp.rank)] - eggsOf(adventure, imp);
        const worst = friendsOf(adventure, imp, (CODDLEHEN.friends + 1) * reach).filter(mayCoddle).sort((a, b) => healthLeft(adventure, a) - healthLeft(adventure, b));
        if (worst[0]) turn(to(worst[0]), 12);
        if (t * haste < CODDLEHEN.swells) return true;
        for (const o of worst.slice(0, most)) if (healthLeft(adventure, o) < 0.95) coddle(adventure, imp, o, reach);
        memory.rest = CODDLEHEN.rests; set('tired');
        return true;
      }
      case 'wind':
        slow(12);
        if (!who || far(who) > CODDLEHEN.far + 2) { set('chase'); return true; }
        turn(to(who), 12); imp.dir = to(who);
        if (t < CODDLEHEN.wind) return true;
        memory.ball = now + CODDLEHEN.balls / haste;
        throwBall(adventure, imp, who, blow(TEND.frost.damage), reach);
        set('snap');
        return true;
      case 'snap': slow(12); if (t >= 260) { memory.rest = CODDLEHEN.rests; set('tired'); } return true;
      default: return rests(imp, step);
    }
  },
};
