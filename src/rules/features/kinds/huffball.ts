// The Huffball, the rare one of the Mushroom Hollow: a puffball on tiny feet that grows as long as nobody stops it.
// Again and again it stands still and takes a huge breath. Enough damage in that moment lets the air out. Otherwise it is a size larger, and leaps further and lands wider and harder.
// At its full size the next breath is too much for it: it bursts, which hurts everyone near, also its friends, and leaves it small and dizzy.
// A breath that comes right after one that was let out can't be stopped, so nobody keeps it small forever.
import type { Imp } from '../imps';
import { prowlers } from './cub';
import type { Kind, KindStep } from './kind';
import { isFrom, tierOf, type TierId } from './ranks';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. A walk is 4.4. Four numbers are for its four sizes. */
export const HUFF = {
  hp: 105, near: 8, body: [1, 1.3, 1.65, 2.05], speed: [3.6, 3.4, 3.2, 3],
  /** Its leap: it squats for `wind` and doesn't turn for the last `lock`. It comes down after `flight`, up to `leap` away, and hurts everyone within `lands`. */
  wind: 640, lock: 190, flight: 460, leap: [3.4, 4, 4.6, 5.2], lands: [0.95, 1.2, 1.55, 1.95], damage: [10, 14, 19, 24], rest: 950,
  leaps: { grunt: 1, scrapper: 1, veteran: 2, elite: 2, master: 3, champion: 3 } satisfies Record<TierId, number>,
  /** It takes a breath this long after the last one, for `breath`. open: how much more hits do then. pops: this part of its health in one breath lets the air out, less for those that last longer, and it is dizzy for `popped`. */
  each: 4600, first: 2600, breath: 1400, open: 1.5, pops: { grunt: 0.16, scrapper: 0.14, veteran: 0.1, elite: 0.07, master: 0.05, champion: 0.035 } satisfies Record<TierId, number>, popped: 1100,
  /** It swells up for `warns` and bursts, this far around and this hard, and does `friends` to other enemies. Then it is dizzy for `dizzy`. */
  warns: 1700, burst: 3.9, hurts: 38, friends: 14, dizzy: 3400,
};
const FULL = 3;
/** `form` holds its size in the last two bits, from 0 to 3, and how far it leaps in the others, so that everyone sees where it lands. */
export const sizeOf = (form: number) => form & 3;
const STEP = 0.2;
export const leapOf = (form: number) => (form >> 2) * STEP;
const formOf = (size: number, leap: number) => size | Math.round(leap / STEP) << 2;

export const HUFFBALL: Kind = {
  one: 'Huffball', many: 'Huffballs', some: 'A Huffball',
  get hp() { return HUFF.hp; }, get damage() { return HUFF.damage[1]!; }, get tired() { return HUFF.rest; },
  radius: 0.36, target: 0.62, speed: 3.6, stroll: 1, sight: 0, lose: 12.5, roam: 16, sprout: 700,
  range: 3, wind: HUFF.wind, lock: HUFF.lock, pounce: HUFF.flight, leap: 3.4, bite: 0.8,
  hurt: 260, dead: 700, temper: Infinity, madPush: 0, killPush: 5, together: 1, tufts: false,
  // Only in the combat lab until Tobias has tried it.
  forest: null,
  form: 0, ofRank: rank => ({ form: isFrom('elite', rank) ? 1 : 0 }), bodyOf: form => HUFF.body[sizeOf(form)]!,
  steady: imp => imp.state !== 'tired' && imp.state !== 'dizzy',
  takes: ({ state }, _angle, hit) => hit.damage * (state === 'swell' || state === 'dizzy' ? HUFF.open : 1),
  // Hits push it, less the larger it is, and never stop it.
  struck: () => true,
  think,
};

function think(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal, set, slow, turn, go, to, far, sees } = step, { now } = adventure, { memory } = imp, { prey } = prowlers(step, HUFF.near);
  const size = sizeOf(imp.form), reach = step.reach * (1 + (step.size - 1) / 2);
  const squat = (at: { x: number; z: number }) => { aim(at); set('crouch'); };
  const aim = (at: { x: number; z: number }) => { imp.dir = to(at); imp.form = formOf(size, Math.max(0.6, Math.min(HUFF.leap[size]! * step.reach, far(at)))); };
  switch (imp.state) {
    case 'idle': {
      // It goes back to how it was while nobody is there.
      const small = isFrom('elite', imp.rank) ? 1 : 0;
      if (size > small && t > 1500) imp.form = small;
      const seen = prey();
      if (!seen) return false;
      imp.target = seen.id; memory.next = now + HUFF.first; set('chase');
      return true;
    }
    case 'swell':
      slow(14);
      if (who) turn(to(who), 3);
      if (!memory.firm && memory.had! - imp.hp >= step.full * HUFF.pops[tierOf(imp.rank)]) { memory.firm = 1; memory.next = now + HUFF.each; memory.lies = HUFF.popped; set('dizzy'); return true; }
      if (t >= HUFF.breath) { memory.firm = 0; memory.next = now + HUFF.each; imp.form = Math.min(FULL, size + 1); set('chase'); }
      return true;
    case 'brace':
      slow(14);
      if (t >= HUFF.warns) {
        for (const p of adventure.players.values()) if (far(p) < HUFF.burst * reach && step.may(p) && sees(p)) step.hurt(p, HUFF.hurts, 2.6);
        for (const other of step.others) if (other.state !== 'dead' && other.troupe !== imp.troupe && far(other) < HUFF.burst * reach) step.bowl(other, HUFF.friends, 3, to(other));
        imp.form = 0; memory.firm = 0; memory.lies = HUFF.dizzy; memory.next = now + HUFF.dizzy + HUFF.first; set('dizzy');
      }
      return true;
    case 'dizzy': slow(9); if (t >= (memory.lies ?? HUFF.popped)) set('chase'); return true;
    case 'crouch':
      slow(14);
      if (who && t < HUFF.wind - HUFF.lock) aim(who);
      imp.facing = imp.dir;
      if (t >= HUFF.wind) { imp.bitten = false; memory.landed = 0; memory.leapt = (memory.leapt ?? 0) + 1; set('spring'); }
      return true;
    case 'spring': {
      const speed = leapOf(imp.form) / HUFF.flight * 1000;
      if (t < HUFF.flight) { imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed; return true; }
      imp.vx = imp.vz = 0;
      if (!memory.landed) {
        memory.landed = 1;
        for (const p of adventure.players.values()) if (far(p) < HUFF.lands[size]! * reach && step.may(p) && sees(p) && step.hurt(p, HUFF.damage[size]!, 1 + size * 0.4)) imp.bitten = true;
      }
      if (t >= HUFF.flight + 160) { if (!imp.bitten && memory.leapt! < HUFF.leaps[tierOf(imp.rank)] && who && far(who) < HUFF.leap[size]! + 2 && sees(who)) squat(who); else set('tired'); }
      return true;
    }
    case 'tired': slow(9); if (t >= HUFF.rest) set('chase'); return true;
    case 'chase':
      if (!who) {
        if (imp.target !== null || memory.next) { imp.target = null; memory.next = 0; if (!goal) set('idle'); return true; }
        const seen = t > 150 ? prey() : null;
        if (seen) imp.target = seen.id;
        return seen !== null;
      }
      memory.next ||= now + HUFF.first;
      if (now >= memory.next && far(who) < 7) { memory.had = imp.hp; set(size === FULL ? 'brace' : 'swell'); return true; }
      if (!sees(who)) return false;
      turn(to(who), 10);
      if (far(who) < HUFF.leap[size]! * 0.9) { if (t > 250) { memory.leapt = 0; squat(who); } if (imp.state === 'chase') go(1.4, to(who) + (imp.id % 2 ? 1.6 : -1.6)); } else go(HUFF.speed[size]!, to(who));
      return true;
    default: return false;
  }
}
/** Where it lands, for the drawing. */
export const landsAt = (form: number, size: number, reach: number) => HUFF.lands[sizeOf(form)]! * reach * (1 + (size - 1) / 2);
export const burstAt = (size: number, reach: number) => HUFF.burst * reach * (1 + (size - 1) / 2);
