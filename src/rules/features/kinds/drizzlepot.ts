// The Drizzlepot, the Meadow's supporter: a pitcher plant that waters its friends. It pours nearly all the time, a little here and a little there, and goes for whoever is dry or about to be.
// Whoever the water touches is better at everything for a few seconds and mends (tending.ts), and people wade slowly through the puddles. A blow stops it for a moment.
// Once the last of its friends is beaten, it drinks all of its water, swells up and fights by itself until it is beaten: drizzlepot-rage.ts.
import { aim, landed, splash, spread, TEND, waters, watersIn, wetFor } from '../tending';
import type { Imp } from '../imps';
import { calms, grownIn, isLast, RAGE, rage, RAGES, strongerIn, turns } from './drizzlepot-rage';
import type { Kind } from './kind';
import { isFrom } from './ranks';
import { cast, keepsBack, rests, SHY, SHY_KIND } from './shy';

/** Distances are in tiles, times in milliseconds. */
export const DRIZZLEPOT = {
  hp: 26, speed: 2.7,
  /** It pours at friends this near (`friends`): first at whoever will be dry the soonest, and then at the others in turns, each at most every `again`. It tips for `tips`, the water flies for `flies`, and then it pours for `pours` before it turns to the next one. After a blow it waits for `stopped`. */
  friends: 8.5, dry: 1000, again: 1700, tips: 160, flies: 260, pours: 620, stopped: 1500,
  /** Without a friend it pours at people this near instead, with a red mark for `swells`, and rests for `rests` after it. */
  far: 7.5, swells: 850, rests: 1600,
};
/** When any of them last poured at each friend, so that two of them share the work. */
const POURED = new WeakMap<Imp, number>();
/** `form` while it pours at a person. The browser shows it by that. */
export const AT_PERSON = 1;

export const DRIZZLEPOT_KIND: Kind = {
  ...SHY_KIND, one: 'Drizzlepot', many: 'Drizzlepots', some: 'A Drizzlepot', hp: DRIZZLEPOT.hp, speed: DRIZZLEPOT.speed, form: 0,
  bodyOf: form => grownIn(form), full: ({ form }) => DRIZZLEPOT.hp * strongerIn(form),
  // While it changes, hardly any blow gets through, so that everybody sees what comes.
  takes: ({ state, form }, _angle, { damage }) => (form === RAGES && state === 'brace' ? damage * RAGE.shell : damage),
  // Once it fights by itself, no blow stops it any more.
  steady: imp => imp.form === RAGES,
  think(imp, step) {
    if (imp.form === RAGES) { if (imp.state === 'idle' && step.t > 1500) calms(imp); return rage(imp, step); }
    if (isLast(imp, step) && step.who) { turns(imp, step); return true; }
    const { memory } = imp, { adventure, t, who, set, slow, turn, to, far, sees, blow, reach } = step, { now } = adventure, at = { x: memory.x ?? imp.x, z: memory.z ?? imp.z };
    const friends = () => watersIn(adventure).filter(o => far(o) < DRIZZLEPOT.friends && sees(o));
    /** Turns to whoever is dry or soon will be, and else to whoever it poured at the longest ago. Returns whether there is one. */
    const next = () => {
      const [one] = friends().map(o => ({ o, wet: wetFor(adventure, o) })).filter(({ o, wet }) => wet < DRIZZLEPOT.dry || now - (POURED.get(o) ?? -Infinity) >= DRIZZLEPOT.again)
        .sort((a, b) => Number(b.wet < DRIZZLEPOT.dry) - Number(a.wet < DRIZZLEPOT.dry) || (POURED.get(a.o) ?? 0) - (POURED.get(b.o) ?? 0) || far(a.o) - far(b.o));
      if (!one) return false;
      memory.for = one.o.id; memory.mark = 0; memory.busy = 1; imp.form = 0; POURED.set(one.o, now);
      return true;
    };
    switch (imp.state) {
      case 'chase': {
        // A blow stopped it in the middle.
        if (memory.busy) { memory.busy = 0; imp.form = 0; memory.ready = now + DRIZZLEPOT.stopped; }
        if (!who) return false;
        if (isFrom('elite', imp.rank) && far(who) < SHY.from && now >= (memory.leapt ?? 0) && keepsBack(imp, who, step)) return true;
        if (now >= (memory.ready ?? 0) && next()) { cast(imp, 'swell', set); return true; }
        if (keepsBack(imp, who, step)) return true;
        if (far(who) > DRIZZLEPOT.far || !sees(who)) return false;
        slow(10); turn(to(who), 8);
        if (t < 300 || now < (memory.ready ?? 0) || friends().length) return true;
        memory.x = who.x; memory.z = who.z; memory.busy = 1; imp.form = AT_PERSON;
        cast(imp, 'swell', set);
        memory.mark = aim(adventure, imp, who, TEND.pool.splash * reach, DRIZZLEPOT.swells, true);
        return true;
      }
      case 'swell': {
        slow(12);
        const person = imp.form === AT_PERSON;
        if (!person && !memory.mark) {
          const friend = watersIn(adventure).find(o => o.id === memory.for);
          if (!friend) { memory.busy = 0; set('chase'); return true; }
          turn(to(friend), 18);
          if (t < DRIZZLEPOT.tips) return true;
          // Where they will be when it gets there.
          const s = DRIZZLEPOT.flies / 1000; memory.x = friend.x + friend.vx * s; memory.z = friend.z + friend.vz * s;
          memory.mark = aim(adventure, imp, { x: memory.x, z: memory.z }, TEND.pool.splash * reach, DRIZZLEPOT.flies, false);
          return true;
        }
        turn(to(at), 14);
        if (t < (person ? DRIZZLEPOT.swells : DRIZZLEPOT.tips + DRIZZLEPOT.flies)) return true;
        if (person) splash(adventure, imp, at, TEND.pool.splash * reach, blow(TEND.pool.damage), TEND.pool.push);
        waters(adventure, imp, at, TEND.pool.splash * reach);
        landed(adventure, memory.mark!);
        memory.grown = 0; memory.pool = spread(adventure, imp, at, TEND.pool.splash * 0.8 * reach, TEND.pool.stays);
        set('toot');
        return true;
      }
      case 'toot': {
        slow(12); turn(to(at), 12);
        if (!memory.grown && t >= DRIZZLEPOT.pours / 2) { memory.grown = 1; spread(adventure, imp, at, TEND.pool.wide * reach, TEND.pool.stays, memory.pool); }
        if (t < DRIZZLEPOT.pours) return true;
        if (imp.form === AT_PERSON) { memory.busy = 0; imp.form = 0; memory.rest = DRIZZLEPOT.rests; set('tired'); return true; }
        // On to the next one, without a pause.
        if (next()) set('swell'); else { memory.busy = 0; set('chase'); }
        return true;
      }
      default: return rests(imp, step);
    }
  },
};
