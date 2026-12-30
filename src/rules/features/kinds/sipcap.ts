// The Sipcap, the Mushroom Hollow's supporter: a mushroom that drinks from people for its friends. A thread creeps along the ground to where someone stood. Whoever is still
// there is tied to it: it drinks their health and feeds it to everyone near it. Three cuts at the thread, or a walk that is long enough, tear it, and that leaves the Sipcap dazed.
// From Elite on it pulls whoever it holds close to it once, among its friends.
import { aim, landed, mayTie, splash, TEND, threadOf, tie } from '../tending';
import type { Kind } from './kind';
import { isFrom, tierOf, type TierId } from './ranks';
import { cast, keepsBack, rests, SHY_KIND } from './shy';

/** Distances are in tiles, times in milliseconds. */
export const SIPCAP = {
  hp: 50, speed: 2.5,
  /** The thread creeps for `swells`, as far as `far`. */
  swells: 850, far: 7, again: 6000, rests: 1000,
  /** So many friends drink with it. */
  feeds: { grunt: 2, scrapper: 2, veteran: 3, elite: 3, master: 4, champion: 5 } satisfies Record<TierId, number>,
};

export const SIPCAP_KIND: Kind = {
  ...SHY_KIND, one: 'Sipcap', many: 'Sipcaps', some: 'A Sipcap', hp: SIPCAP.hp, speed: SIPCAP.speed, target: 0.65, radius: 0.4,
  think(imp, step) {
    const { memory } = imp, { adventure, t, who, set, slow, turn, to, far, sees, may, blow, reach, haste } = step, { now } = adventure, at = { x: memory.x ?? imp.x, z: memory.z ?? imp.z };
    switch (imp.state) {
      case 'chase':
        if (!who) return false;
        if (keepsBack(imp, who, step, false)) return true;
        if (far(who) > SIPCAP.far || !sees(who)) return false;
        slow(10); turn(to(who), 8);
        if (t < 300 || now < (memory.ready ?? 0) || !may(who) || !mayTie(adventure, who)) return true;
        memory.x = who.x; memory.z = who.z; memory.ready = now + (SIPCAP.again + SIPCAP.swells) / haste;
        cast(imp, 'swell', set);
        memory.mark = aim(adventure, imp, 'creep', who, TEND.thread.wide * reach, SIPCAP.swells / haste);
        return true;
      case 'swell': {
        slow(12); turn(to(at), 12);
        if (t * haste < SIPCAP.swells) return true;
        // A dash or a raised shield keeps it off, like any blow.
        const caught = splash(adventure, imp, at, TEND.thread.wide * reach, blow(TEND.thread.damage)).find(p => mayTie(adventure, p));
        landed(adventure, memory.mark!, !!caught);
        if (!caught) { memory.rest = SIPCAP.rests; set('tired'); return true; }
        imp.memory.grip = 0; set('toot');
        tie(adventure, imp, caught, { reach, drains: blow(TEND.thread.drains), bites: isFrom('elite', imp.rank) ? blow(TEND.thread.bites) : 0, feeds: SIPCAP.feeds[tierOf(imp.rank)] });
        return true;
      }
      case 'toot':
        slow(12); if (who) turn(to(who), 8);
        if (t > 100 && !threadOf(adventure, imp)) { memory.ready = now + SIPCAP.again / haste; memory.rest = SIPCAP.rests; set('tired'); }
        return true;
      default: return rests(imp, step);
    }
  },
};
