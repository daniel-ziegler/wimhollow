// The Geodeer, the rare one of the mountain: a stag of stone with a geode inside. It charges along a line, in a straight run.
// Hurt enough, it cracks and splits down the middle. The two halves get on both sides of whoever they are after and charge from there at once.
// Beat one half, and the other slowly grows it back out of crystals. So people bring both low first, and then finish them close together.
import type { Imp } from '../imps';
import { prowlers } from './cub';
import type { Kind, KindStep } from './kind';
import { tierOf, type TierId } from './ranks';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. A walk is 4.4. */
export const DEER = {
  hp: 88, near: 9, speed: 4.3,
  /** It paws for `wind` and doesn't turn for the last `lock`. Then it runs `long` tiles in `run`. The first number is for a whole one, the second for a half. */
  wind: [780, 720], lock: 240, long: [6.4, 5.4], run: [540, 480], wide: [0.72, 0.5], damage: [22, 13], rest: [1250, 1050],
  /** From how near it charges, and how far to the side of people the halves stand first. waits: so long for the other one, at most. */
  from: [5.4, 4.4], beside: 3.2, waits: 1500,
  /** It splits at this part of its health, after `cracks`. Hits do only `shell` of their damage meanwhile. */
  splits: 0.62, cracks: 800, shell: 0.35, thrown: 8, tumbles: 520,
  /** The other half is back after `grows`, with this part of its health. */
  grows: 7200, back: 0.55, pushes: 700,
  times: { grunt: 1, scrapper: 1, veteran: 2, elite: 2, master: 2, champion: 3 } satisfies Record<TierId, number>,
};
/** `form`: which halves are in it, and in the two bits after that how far the missing one has grown back. */
export const LEFT = 1, RIGHT = 2, WHOLE = LEFT | RIGHT, STAGES = 3;
export const halvesIn = (form: number) => form & WHOLE;
export const grownIn = (form: number) => form >> 2;
export const isWhole = (form: number) => halvesIn(form) === WHOLE;
const which = (form: number): 0 | 1 => (isWhole(form) ? 0 : 1);
export const chargeOf = (form: number, size: number, reach: number) => ({ long: DEER.long[which(form)]! * reach, wide: DEER.wide[which(form)]! * size, wind: DEER.wind[which(form)]!, run: DEER.run[which(form)]! });

export const GEODEER: Kind = {
  one: 'Geodeer', many: 'Geodeer', some: 'A Geodeer',
  get hp() { return DEER.hp; }, get damage() { return DEER.damage[0]!; }, get speed() { return DEER.speed; }, get tired() { return DEER.rest[0]!; },
  radius: 0.48, target: 0.8, stroll: 1.3, sight: 0, lose: 14, roam: 18, sprout: 700,
  range: 5, wind: DEER.wind[0]!, lock: DEER.lock, pounce: DEER.run[0]!, leap: DEER.long[0]!, bite: 0.7,
  hurt: 240, dead: 750, temper: Infinity, madPush: 0, killPush: 3, together: 2, tufts: false,
  // Only in the combat lab until Tobias has tried it.
  forest: null,
  form: WHOLE, full: ({ form }) => (isWhole(form) ? DEER.hp : DEER.hp / 2), bodyOf: form => (isWhole(form) ? 1 : 0.8),
  steady: imp => imp.state !== 'tired' && imp.state !== 'tumble',
  takes: ({ state }, _angle, hit) => hit.damage * (state === 'peel' ? DEER.shell : 1),
  struck: () => true,
  think,
};

function think(imp: Imp, step: KindStep): boolean {
  const { t, who, goal, set, slow, turn, go, to, far, sees } = step, { memory } = imp, { prey } = prowlers(step, DEER.near);
  const other = step.kin[0], whole = isWhole(imp.form), k = which(imp.form), charge = chargeOf(imp.form, step.size, step.reach);
  const times = DEER.times[tierOf(imp.rank)];
  if (!whole) grow(imp, other, step, times);
  if (whole && !memory.split && imp.hp <= step.full * DEER.splits && imp.state !== 'pounce' && imp.state !== 'peel' && imp.state !== 'idle') { set('peel'); return true; }
  switch (imp.state) {
    case 'idle': {
      // Nobody is there any more, so the halves find together again.
      if (!whole && other?.state === 'idle') { if (imp.id < other.id) { if (far(other) < 1.3) { imp.form = WHOLE; imp.hp += other.hp; memory.split = 0; } } else if (isWhole(other.form)) { step.leave(); return true; } else if (far(other) >= 1.2) { turn(to(other), 6); go(2, to(other)); return true; } }
      else if (!whole && !other && t > 2500) { imp.form = WHOLE; memory.split = 0; }
      const seen = prey();
      if (!seen) return false;
      imp.target = seen.id; set('chase');
      return true;
    }
    case 'peel':
      slow(14);
      if (t >= DEER.cracks) {
        memory.split = 1;
        const had = imp.hp, half = step.split(RIGHT);
        if (!half) { set('chase'); return true; }
        imp.form = LEFT; imp.hp = half.hp = Math.max(1, Math.round(had / 2 * 10) / 10);
        half.memory.split = 1; half.facing = imp.facing;
        // Each to its own side.
        for (const [one, side] of [[imp, 1], [half, -1]] as const) { one.vx = Math.cos(imp.facing) * side * DEER.thrown; one.vz = -Math.sin(imp.facing) * side * DEER.thrown; }
        set('tumble');
      }
      return true;
    case 'tumble': slow(4.5); if (t >= DEER.tumbles) { memory.asked = 0; set('chase'); } return true;
    // The missing half comes out of it.
    case 'gather':
      slow(14);
      if (t >= DEER.pushes) {
        const half = step.split(WHOLE & ~halvesIn(imp.form));
        imp.form = halvesIn(imp.form); memory.alone = 0;
        if (half) {
          memory.grown = (memory.grown ?? 0) + 1;
          // step.full is that of a half here.
          half.hp = Math.max(1, Math.round(step.full * DEER.back * 10) / 10); half.memory.split = 1; half.memory.grown = memory.grown; half.facing = imp.facing;
          const side = imp.form === LEFT ? -1 : 1; half.vx = Math.cos(imp.facing) * side * DEER.thrown; half.vz = -Math.sin(imp.facing) * side * DEER.thrown;
        }
        set('chase');
      }
      return true;
    case 'wind':
      slow(14);
      if (who && t < charge.wind - DEER.lock) imp.dir = to(who);
      imp.facing = imp.dir;
      if (t >= charge.wind) { imp.bitten = false; set('pounce'); }
      return true;
    case 'pounce': {
      if (t >= charge.run) { imp.vx *= 0.25; imp.vz *= 0.25; memory.asked = 0; set('tired'); return true; }
      const speed = charge.long / charge.run * 1000;
      imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
      for (const p of step.adventure.players.values()) if (memory[`cut${p.id}`] !== imp.since && far(p) < charge.wide + 0.1 && step.may(p) && sees(p)) { memory[`cut${p.id}`] = imp.since; if (step.hurt(p, DEER.damage[k]!, 1.8)) imp.bitten = true; }
      return true;
    }
    case 'tired': slow(9); if (t >= DEER.rest[k]!) set('chase'); return true;
    case 'chase': {
      if (!who) {
        if (memory.angry) { memory.angry = 0; imp.target = null; if (!goal) set('idle'); return true; }
        const seen = t > 150 ? prey() : null;
        if (seen) imp.target = seen.id;
        return seen !== null;
      }
      memory.angry = 1;
      if (!sees(who)) return false;
      const gap = far(who);
      if (other && !whole) { beside(imp, other, step, who); return true; }
      turn(to(who), 10);
      if (gap < DEER.from[k]!) { if (t > 350) { imp.dir = to(who); set('wind'); } if (imp.state === 'chase') go(gap < 2.5 ? 2.6 : 1.8, to(who) + (imp.id % 2 ? 1.9 : -1.9)); } else go(DEER.speed, to(who));
      return true;
    }
    default: return false;
  }
}

/** A half goes to its own side of someone, straight across from the other one, and they charge together. */
function beside(imp: Imp, other: Imp, step: KindStep, who: { x: number; z: number }) {
  const { t, go, turn, to, far, set } = step, { memory } = imp, { now } = step.adventure;
  // The line through both of them turns with where they are, so neither has to run around far.
  const across = Math.atan2(imp.x - other.x, imp.z - other.z), at = { x: who.x + Math.sin(across) * DEER.beside, z: who.z + Math.cos(across) * DEER.beside };
  const is = far(at) < 0.9, ready = is && t > 250;
  if (ready) memory.asked ||= now; else if (!is && t < 200) memory.asked = 0;
  if (ready && (other.memory.asked || other.state === 'wind' || now - (memory.asked || now) > DEER.waits || other.target !== imp.target)) { imp.dir = to(who); set('wind'); if (imp.state !== 'chase') return; }
  // Around them and not through them.
  const way = to(at), straight = to(who), off = Math.atan2(Math.sin(way - straight), Math.cos(way - straight));
  if (is) { turn(straight, 12); step.slow(6); } else { const a = far(who) < 2.4 && Math.abs(off) < 0.8 ? straight + (off < 0 ? -1.3 : 1.3) : way; turn(a, 10); go(DEER.speed * 1.25, a); }
}

/** Alone, it grows its other half again, as often as its step allows. */
function grow(imp: Imp, other: Imp | undefined, step: KindStep, times: number) {
  const { memory } = imp, { now } = step.adventure;
  if (other || !step.who || (memory.grown ?? 0) >= times) { if (memory.alone || grownIn(imp.form)) { memory.alone = 0; imp.form = halvesIn(imp.form); } return; }
  memory.alone ||= now;
  const much = (now - memory.alone) / DEER.grows;
  if (imp.state !== 'gather') imp.form = halvesIn(imp.form) | Math.min(STAGES, Math.floor(much * (STAGES + 1))) << 2;
  if (much >= 1 && (imp.state === 'chase' || imp.state === 'tired')) step.set('gather');
}
