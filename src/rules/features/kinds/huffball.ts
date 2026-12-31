// The Huffball, the rare one of the Mushroom Hollow: a puffball that wiggles after people on its tentacles, with the sting of a scorpion on its head.
// It throws a tentacle at everyone near, and each that holds on drinks a little of their strength, speed and health, over and over. All of that goes into the Huffball, which grows and mends itself (tendrils.ts).
// Its stings whip forward one after the other, from Veteran on several times in a row, and whoever keeps away from it is leapt at.
// Nothing cuts a tentacle. Only distance tears it, and a tight one drags the Huffball along. So people dash as the tentacles come, or walk until it is tight and dash then, or leave a stunned one behind.
import type { Imp } from '../imps';
import { mayCling, pullsAt, reachOut, TENDRIL, WEAK } from '../tendrils';
import { soonAt, follow } from './aim';
import { prowlers } from './cub';
import type { Kind, KindStep } from './kind';
import { isFrom, tierOf, type TierId } from './ranks';
import { longer, LONGER } from './tells';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. A walk is 4.4. Four numbers are for its four sizes. */
export const HUFF = {
  hp: 88, near: 8, body: [1, 1.14, 1.3, 1.48], speed: 4.1,
  /** How far it sways from side to side as it goes, in radians, and how fast. */
  sways: 0.55, swing: 170,
  /** It raises its tentacles for `raises`, and throws them again after `again`. first: from when it notices someone. */
  raises: 520, again: 5200, first: 900,
  /** A sting: the first one takes `wind`, each one after that `next`, and it doesn't turn for the last `lock`. It is out for `out`, and hits along a lane. */
  sting: { from: 2.8, wind: 480, next: 270, lock: 130, out: 150, long: 3.4, wide: 0.42, damage: 13, push: 0.7 },
  stings: { grunt: 1, scrapper: 2, veteran: 2, elite: 3, master: 4, champion: 5 } satisfies Record<TierId, number>,
  /** Its leap at whoever is further away than `from`. It lands after `flight` and hurts everyone within `lands`. */
  leap: { from: 3.7, wind: 560, lock: 170, flight: 420, lands: 1.15, damage: 15, push: 1.1 },
  far: { grunt: 4.2, scrapper: 4.6, veteran: 5.4, elite: 7, master: 7.4, champion: 8 } satisfies Record<TierId, number>,
  leaps: { grunt: 6500, scrapper: 6000, veteran: 4800, elite: 3400, master: 3000, champion: 2600 } satisfies Record<TierId, number>,
  rest: 900,
};
/** `form` holds its size in the last two bits, from 0 to 3, and how far it leaps in the others, so that everyone sees where it lands. */
export const sizeOf = (form: number) => form & 3;
/** How long each sting after the first draws back, and how long it rests once it has stung so often. */
export const nextOf = () => HUFF.sting.next + longer('huffball', LONGER.huffball.next);
const restsFor = (stings: number) => HUFF.rest - Math.min(longer('huffball', LONGER.huffball.most), longer('huffball', LONGER.huffball.next) * Math.max(0, stings - 1));
const STEP = 0.2;
export const leapOf = (form: number) => (form >> 2) * STEP;
const formOf = (size: number, leap: number) => size | Math.round(leap / STEP) << 2;
/** How large it is by what it has drunk. */
const grownBy = (sips: number) => Math.min(3, Math.floor(sips / WEAK.most * 3 + 1e-6));

export const HUFFBALL: Kind = {
  one: 'Huffball', many: 'Huffballs', some: 'A Huffball',
  get hp() { return HUFF.hp; }, get damage() { return HUFF.sting.damage; }, get tired() { return HUFF.rest; }, get speed() { return HUFF.speed; },
  radius: 0.36, target: 0.64, stroll: 1, sight: 0, lose: 13, roam: 17, sprout: 700,
  range: 2.8, wind: HUFF.sting.wind, lock: HUFF.sting.lock, pounce: HUFF.leap.flight, leap: 4.2, bite: 0.8,
  hurt: 260, dead: 700, temper: Infinity, madPush: 0, killPush: 5, together: 1, tufts: false,
  // Its few homes are in ../rares.ts.
  forest: null,
  form: 0, bodyOf: form => HUFF.body[sizeOf(form)]!,
  steady: imp => imp.state !== 'tired',
  // Hits push it, and never stop it.
  struck: () => true,
  think,
};

function think(imp: Imp, step: KindStep): boolean {
  const did = acts(imp, step), pulls = imp.state === 'spring' ? null : pullsAt(step.adventure, imp);
  // Whatever it does, a tight tentacle drags it along.
  if (pulls) { const a = step.to(pulls); imp.vx = Math.sin(a) * TENDRIL.pulls; imp.vz = Math.cos(a) * TENDRIL.pulls; }
  return did;
}
function acts(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal, set, slow, turn, go, to, far, sees } = step, { now } = adventure, { memory } = imp, { prey } = prowlers(step, HUFF.near), tier = tierOf(imp.rank);
  const sips = memory.sips ?? 0, size = grownBy(sips), S = HUFF.sting, L = HUFF.leap, harder = 1 + sips * WEAK.gives;
  if (imp.state !== 'crouch' && imp.state !== 'spring') imp.form = size;
  follow(imp, who);
  const aim = () => { if (!who) return; const at = soonAt(imp, who, L.flight * 0.7); imp.dir = at.dir; imp.form = formOf(size, Math.max(0.8, Math.min(HUFF.far[tier] * step.reach, at.far))); };
  switch (imp.state) {
    case 'idle': {
      // What it drank wears off while nobody is there.
      if (t > 3000) memory.sips = 0;
      const seen = prey();
      if (!seen) return false;
      imp.target = seen.id; memory.reaches = now + HUFF.first; set('chase');
      return true;
    }
    case 'swell':
      slow(8);
      if (who) turn(to(who), 8);
      if (t >= HUFF.raises) {
        memory.reaches = now + HUFF.again;
        for (const p of adventure.players.values()) if (far(p) < TENDRIL.from * step.reach && step.may(p) && sees(p) && mayCling(adventure, imp, p)) reachOut(adventure, imp, p);
        set('chase');
      }
      return true;
    // Its stings: `wind` is before the first and `peek` before each one after it.
    case 'wind': case 'peek': {
      const long = imp.state === 'wind' ? S.wind : nextOf();
      slow(imp.state === 'wind' ? 10 : 5);
      if (who && t < long - S.lock) imp.dir = isFrom('elite', imp.rank) ? soonAt(imp, who, S.lock + 60).dir : to(who);
      imp.facing = imp.dir;
      if (t >= long) { memory.stung = (memory.stung ?? 0) + 1; set('slash'); }
      return true;
    }
    case 'slash': {
      const { long, wide } = stingOf(step.size, step.reach);
      // It leans into each one a little.
      if (t < 70) { imp.vx = Math.sin(imp.dir) * 4; imp.vz = Math.cos(imp.dir) * 4; } else slow(14);
      for (const p of adventure.players.values()) {
        const dx = p.x - imp.x, dz = p.z - imp.z, on = dx * Math.sin(imp.dir) + dz * Math.cos(imp.dir), off = Math.abs(dx * Math.cos(imp.dir) - dz * Math.sin(imp.dir));
        if (on > -0.2 && on < long && off < wide && memory[`cut${p.id}`] !== imp.since && step.may(p) && sees(p)) { memory[`cut${p.id}`] = imp.since; step.hurt(p, S.damage * harder, S.push); }
      }
      if (t >= S.out) set(memory.stung! < HUFF.stings[tier] && who && far(who) < long + 1.5 ? 'peek' : 'tired');
      return true;
    }
    case 'crouch':
      slow(14);
      if (t < L.wind - L.lock) aim();
      imp.facing = imp.dir;
      if (t >= L.wind) { memory.landed = 0; set('spring'); }
      return true;
    case 'spring': {
      const speed = leapOf(imp.form) / L.flight * 1000;
      if (t < L.flight) { imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed; return true; }
      imp.vx = imp.vz = 0;
      if (!memory.landed) { memory.landed = 1; for (const p of adventure.players.values()) if (far(p) < landsAt(step.size, step.reach) && step.may(p) && sees(p)) step.hurt(p, L.damage * harder, L.push); }
      // From Elite on it stings as soon as it is there.
      if (t >= L.flight + 140) { memory.stung = 0; if (isFrom('elite', imp.rank) && who && far(who) < S.from + 1) { imp.dir = to(who); set('peek'); } else set('tired'); }
      return true;
    }
    case 'tired': slow(9); if (t >= restsFor(memory.stung ?? 0)) set('chase'); return true;
    case 'chase': {
      if (!who) {
        if (imp.target !== null || memory.reaches) { imp.target = null; memory.reaches = 0; if (!goal) set('idle'); return true; }
        const seen = t > 150 ? prey() : null;
        if (seen) imp.target = seen.id;
        return seen !== null;
      }
      memory.reaches ||= now + HUFF.first; memory.leaps ||= now + 1500;
      if (!sees(who)) return false;
      const gap = far(who), quick = HUFF.speed * (1 + sips * WEAK.hurries);
      if (now >= memory.reaches && [...adventure.players.values()].some(p => far(p) < TENDRIL.from * step.reach * 0.85 && step.may(p) && sees(p) && mayCling(adventure, imp, p))) { set('swell'); return true; }
      if (gap > L.from && gap < HUFF.far[tier] * step.reach + 0.8 && now >= memory.leaps && t > 200) { aim(); set('crouch'); if ((imp.state as string) === 'crouch') { memory.leaps = now + HUFF.leaps[tier]; return true; } }
      if (gap < S.from * step.reach && t > 200) { memory.stung = 0; imp.dir = to(who); set('wind'); if ((imp.state as string) === 'wind') return true; }
      turn(to(who), 11);
      // It wiggles along. Close up it goes around people.
      const sway = Math.sin(now / HUFF.swing + imp.id) * HUFF.sways;
      if (gap < 1.9) go(quick * 0.6, to(who) + (imp.id % 2 ? 1.6 : -1.6) + sway); else go(quick, to(who) + sway);
      return true;
    }
    default: return false;
  }
}
/** Where a sting hits, and where it lands, for the drawing too. */
export const stingOf = (size: number, reach: number) => ({ long: HUFF.sting.long * reach * (1 + (size - 1) / 2), wide: HUFF.sting.wide * size });
export const landsAt = (size: number, reach: number) => HUFF.leap.lands * reach * (1 + (size - 1) / 2);
