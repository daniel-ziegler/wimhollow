// The Drizzlepot, the Meadow's supporter: a pitcher plant that waters its friends. It tips over and pours a pool where one of them fights. Friends who stand in it mend,
// hit harder and run faster, and people wade through it slowly. A blow stops it from pouring, and a pool helps nobody who fights somewhere else.
import { friendsOf, healthLeft, landed, aim, splash, spread, TEND } from '../tending';
import type { Kind } from './kind';
import { cast, keepsBack, rests, SHY_KIND } from './shy';

/** Distances are in tiles, times in milliseconds. */
export const DRIZZLEPOT = {
  hp: 26, speed: 2.7,
  /** It tips over for `swells`, and then pours for `pours`. It pours at friends this near, and at people this near. */
  swells: 950, pours: 2200, far: 7.5, friends: 9, again: 6500, rests: 900,
};
/** How often the pool grows while it pours. */
const GROWS = 4;

export const DRIZZLEPOT_KIND: Kind = {
  ...SHY_KIND, one: 'Drizzlepot', many: 'Drizzlepots', some: 'A Drizzlepot', hp: DRIZZLEPOT.hp, speed: DRIZZLEPOT.speed,
  think(imp, step) {
    const { memory } = imp, { adventure, t, who, set, slow, turn, to, far, sees, blow, reach, haste } = step, { now } = adventure, at = { x: memory.x ?? imp.x, z: memory.z ?? imp.z };
    switch (imp.state) {
      case 'chase': {
        if (!who) return false;
        if (keepsBack(imp, who, step, true)) return true;
        if (far(who) > DRIZZLEPOT.far || !sees(who)) return false;
        slow(10); turn(to(who), 8);
        if (t < 300 || now < (memory.ready ?? 0)) return true;
        const friends = friendsOf(adventure, imp, DRIZZLEPOT.friends), worst = [...friends].sort((a, b) => healthLeft(adventure, a) - healthLeft(adventure, b))[0];
        // Where the most hurt one stands. While they are all well it pours where the fight is.
        const spot = worst && healthLeft(adventure, worst) < 0.85 ? worst : friends.sort((a, b) => Math.hypot(a.x - who.x, a.z - who.z) - Math.hypot(b.x - who.x, b.z - who.z))[0] ?? who;
        memory.x = spot.x; memory.z = spot.z; memory.ready = now + (DRIZZLEPOT.again + DRIZZLEPOT.swells + DRIZZLEPOT.pours) / haste;
        cast(imp, 'swell', set);
        memory.mark = aim(adventure, imp, 'pour', spot, TEND.pool.splash * reach, DRIZZLEPOT.swells / haste);
        return true;
      }
      case 'swell':
        slow(12); turn(to(at), 12);
        if (t * haste < DRIZZLEPOT.swells) return true;
        splash(adventure, imp, at, TEND.pool.splash * reach, blow(TEND.pool.damage));
        landed(adventure, memory.mark!);
        memory.grown = 0; memory.pool = spread(adventure, imp, 'pool', at, TEND.pool.splash * reach, TEND.pool.stays);
        set('toot');
        return true;
      case 'toot': {
        slow(12); turn(to(at), 12);
        const grown = Math.min(GROWS, Math.floor(t / DRIZZLEPOT.pours * GROWS));
        if (grown > memory.grown!) { memory.grown = grown; spread(adventure, imp, 'pool', at, (TEND.pool.splash + (TEND.pool.wide - TEND.pool.splash) * grown / GROWS) * reach, TEND.pool.stays, memory.pool); }
        if (t >= DRIZZLEPOT.pours) { memory.rest = DRIZZLEPOT.rests; set('tired'); }
        return true;
      }
      default: return rests(imp, step);
    }
  },
};
