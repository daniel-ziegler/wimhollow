// The Prismhorn, the rare one of the mountain: a round cut gem in stubby boots of stone, with one long horn of crystal. It is a clock that ticks.
// Again and again its shell comes off in two halves, which fly apart, lie there for a moment and then slide back together. If they meet, they close and become another Prismhorn, a smaller one.
// That one sheds its own shell once, and the smallest never do. So there is always an end, but whoever doesn't break one of the halves in time soon has a whole herd to fight.
// One half is enough: the other crumbles without it.
import type { Imp } from '../imps';
import { soonAt, follow } from './aim';
import { prowlers } from './cub';
import type { Kind, KindStep } from './kind';
import { isFrom, tierOf, type TierId } from './ranks';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. A walk is 4.4. Three numbers are for its three sizes, the first one and those that come out of shells. */
export const PRISM = {
  hp: 90, near: 9, speed: [4.2, 4.6, 5], body: [1, 0.76, 0.56], strength: [1, 0.6, 0.38],
  /** The part of its health that each size has, and one half that becomes this size. */
  share: [1, 0.26, 0.1], half: [0, 0.11, 0.06],
  /** It lowers its horn for `wind` and doesn't turn for the last `lock`. Then it runs `long` tiles in `run`. */
  wind: 780, lock: 220, long: [7.4, 6.2, 5.2], run: 390, wide: 0.6, damage: 21, push: 1.8, rest: 1050, from: 6,
  /** A second charge right after the first, only this long in the coming, from Elite on. turns: from the charge of one to that of the next. */
  again: 460, turns: 520,
  /** It shines for `shines`, and its shell flies off. The first time after `first`, and then after `each`. bare: so long it has none, and hits do this much more. */
  first: 2600, shines: 750, each: 7000, bare: 3200, open: 1.25,
  /** How often one of each size does that. */
  sheds: { grunt: [2, 1, 0], scrapper: [2, 1, 0], veteran: [3, 1, 0], elite: [3, 1, 0], master: [3, 1, 0], champion: [4, 1, 0] } satisfies Record<TierId, readonly number[]>,
  /** Never more than this many of them at once, with the halves. */
  most: 7,
};
/** The halves fly for `flies`, `out` tiles far, and lie there for `lies`. Then they slide together, slowly at first, and close when they are `meet` apart, for the size of the first one, because they can't get into each other. They crumble after `late`, if something keeps them apart that long. */
export const HALF = { flies: 480, out: [0, 3.1, 2.5], lies: 900, from: 0.7, more: 1.5, meet: 1.05, late: 9000, closes: 520 };
/** `form`: its size in the first two bits, for a half the one that it becomes. Then which half it is, or 0 for a whole one. BARE: without its shell. */
export const BARE = 16;
export const sizeOf = (form: number) => form & 3;
/** 0: a whole one, 1 or 2: a half. */
export const halfOf = (form: number) => (form >> 2) & 3;
const isHalf = ({ form }: { readonly form: number }) => halfOf(form) > 0;
const shareOf = (form: number) => (halfOf(form) ? PRISM.half : PRISM.share)[sizeOf(form)]!;

export const PRISMHORN: Kind = {
  one: 'Prismhorn', many: 'Prismhorns', some: 'A Prismhorn',
  get hp() { return PRISM.hp; }, get damage() { return PRISM.damage; }, get speed() { return PRISM.speed[0]!; }, get tired() { return PRISM.rest; },
  radius: 0.42, target: 0.72, stroll: 1.2, sight: 0, lose: 14, roam: 18, sprout: 700,
  range: 5, wind: PRISM.wind, lock: PRISM.lock, pounce: PRISM.run, leap: PRISM.long[0]!, bite: 0.6,
  hurt: 240, dead: 700, temper: Infinity, madPush: 0, killPush: 3, together: 4, tufts: false,
  // Only in the combat lab until Tobias has tried it.
  forest: null,
  form: 0, extra: isHalf, full: ({ form }) => PRISM.hp * shareOf(form),
  bodyOf: form => PRISM.body[sizeOf(form)]! * (halfOf(form) ? 1.05 : 1),
  steady: imp => imp.state === 'peel' || imp.state === 'gather',
  takes: ({ form }, _angle, hit) => hit.damage * (form & BARE ? PRISM.open : 1),
  struck: () => true,
  think: (imp, step) => (isHalf(imp) ? half(imp, step) : whole(imp, step)),
};

function whole(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal, set, slow, turn, go, to, far, sees } = step, { now } = adventure, { memory } = imp, { prey } = prowlers(step, PRISM.near), size = sizeOf(imp.form), speed = PRISM.speed[size]!;
  if (imp.form & BARE && now >= (memory.closed ?? 0)) imp.form = size;
  follow(imp, who);
  /** Whether it has a shell to shed, and there is room for what may come of it. */
  const sheds = () => now >= (memory.splits ?? Infinity) && (memory.shed ?? 0) < PRISM.sheds[tierOf(imp.rank)][size]! && step.kin.length + 3 + 2 * step.kin.filter(o => o.state === 'peel').length <= PRISM.most;
  switch (imp.state) {
    case 'idle': {
      const seen = prey();
      if (!seen) return false;
      imp.target = seen.id; memory.splits = now + PRISM.first; set('chase');
      return true;
    }
    case 'peel': slow(12); if (t >= PRISM.shines) { shed(imp, step); set('tired'); } return true;
    // It has just closed out of two halves.
    case 'gather': slow(12); if (who) turn(to(who), 8); if (t >= HALF.closes) set('chase'); return true;
    case 'wind': {
      const long = imp.mad ? PRISM.again : PRISM.wind;
      slow(14);
      if (who && t < long - PRISM.lock) imp.dir = isFrom('elite', imp.rank) ? soonAt(imp, who, PRISM.lock + PRISM.run / 2).dir : to(who);
      imp.facing = imp.dir;
      if (t >= long) set('pounce');
      return true;
    }
    case 'pounce': {
      if (t >= PRISM.run) {
        imp.vx *= 0.2; imp.vz *= 0.2;
        if (isFrom('elite', imp.rank) && !imp.mad && who && far(who) < PRISM.from + 2 && sees(who)) { imp.mad = true; imp.dir = to(who); set('wind'); } else set('tired');
        return true;
      }
      const { long, wide } = chargeOf(step.size, step.reach, imp.form), fast = long / PRISM.run * 1000;
      imp.vx = Math.sin(imp.dir) * fast; imp.vz = Math.cos(imp.dir) * fast;
      for (const p of adventure.players.values()) if (memory[`cut${p.id}`] !== imp.since && far(p) < wide + 0.12 && step.may(p) && sees(p)) { memory[`cut${p.id}`] = imp.since; step.hurt(p, PRISM.damage * PRISM.strength[size]!, PRISM.push * PRISM.strength[size]!); }
      return true;
    }
    case 'tired': slow(9); if (t >= PRISM.rest) set('chase'); return true;
    case 'chase': {
      if (!who) {
        if (memory.angry) { memory.angry = 0; imp.target = null; if (!goal) set('idle'); return true; }
        const seen = t > 150 ? prey() : null;
        if (seen) imp.target = seen.id;
        return seen !== null;
      }
      memory.angry = 1; memory.splits ??= now + PRISM.first;
      if (!sees(who)) return false;
      const gap = far(who), from = PRISM.from * chargeOf(1, 1, imp.form).long / PRISM.long[0]!;
      if (sheds() && gap < 8) { set('peel'); return true; }
      turn(to(who), 10);
      if (gap < from) {
        // They take turns: whoever charges tells the others when the next one may.
        const others = step.kin.filter(o => !isHalf(o));
        if (t > 350 && now >= (memory.turn ?? 0)) { imp.mad = false; imp.dir = to(who); set('wind'); if ((imp.state as string) === 'wind') { for (const o of others) o.memory.turn = now + PRISM.turns; return true; } }
        go(gap < 2.5 ? 2.6 : 1.8, to(who) + (imp.id % 2 ? 1.9 : -1.9));
      } else go(speed, to(who));
      return true;
    }
    default: return false;
  }
}

/** Its shell comes off to both sides, where there is most room. */
function shed(imp: Imp, step: KindStep) {
  const { adventure } = step, { now } = adventure, { memory } = imp, size = sizeOf(imp.form) + 1, out = HALF.out[size]!, room = (a: number) => { let far = 0; while (far < out && adventure.land.isFree(imp.x + Math.sin(a) * (far + 0.3), imp.z + Math.cos(a) * (far + 0.3), 0.3)) far += 0.3; return far; };
  let way = 0, most = -1;
  // To both sides of whoever it is after rather than at them and away.
  const start = imp.facing + Math.PI / 2 + (adventure.random() - 0.5) * 0.8;
  for (let i = 0; i < 6; i++) { const a = start + i / 6 * Math.PI, much = Math.min(room(a), room(a + Math.PI)); if (much > most + 0.4) { most = much; way = a; } }
  memory.shed = (memory.shed ?? 0) + 1; memory.splits = now + PRISM.each; memory.closed = now + PRISM.bare;
  imp.form = sizeOf(imp.form) | BARE;
  const full = step.full / shareOf(imp.form), pair = now + imp.id;
  for (const side of [1, 2]) {
    const piece = step.split(size | side << 2), a = way + (side === 2 ? Math.PI : 0);
    if (!piece) continue;
    // Its inside looks at the other one.
    piece.hp = Math.max(1, Math.round(full * shareOf(piece.form))); piece.facing = a + Math.PI; piece.dir = a; piece.memory.pair = pair; piece.memory.out = Math.max(0.6, Math.min(out, room(a)));
  }
}

function half(imp: Imp, step: KindStep): boolean {
  const { adventure, t, set, slow, to, far } = step, { now } = adventure, { memory } = imp, other = step.kin.find(o => o.memory.pair === memory.pair && (isHalf(o) || memory.taken)), one = step.kin.find(o => !isHalf(o));
  memory.lives ||= now;
  // The other half has closed the shell already, with this one in it.
  if (memory.taken) { step.leave(); return true; }
  if (!other || one?.returning || one?.state === 'idle' || now - memory.lives > HALF.late) { imp.vx = imp.vz = 0; set('dead'); return true; }
  switch (imp.state) {
    case 'tumble': {
      if (t >= HALF.flies) { imp.vx = imp.vz = 0; set('scoot'); return true; }
      const speed = 2 * memory.out! / HALF.flies * 1000 * (1 - t / HALF.flies);
      imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
      return true;
    }
    case 'scoot': slow(9); imp.facing = to(other); if (t >= HALF.lies) set('rush'); return true;
    case 'rush': {
      const a = to(other);
      imp.facing = a;
      if (far(other) < HALF.meet * step.size * PRISM.body[sizeOf(imp.form)]! && other.state === 'rush') { close(imp, other, step); return true; }
      step.go(HALF.from + HALF.more * Math.min(2, t / 1000), a);
      return true;
    }
    default: set('rush'); return true;
  }
}
function close(imp: Imp, other: Imp, step: KindStep) {
  const { now } = step.adventure, full = step.full / shareOf(imp.form), whole = shareOf(sizeOf(imp.form));
  // What people did to the halves already counts.
  const left = Math.max(0.5, Math.min(1, (imp.hp + other.hp) / (2 * step.full)));
  other.memory.taken = 1; other.vx = other.vz = 0;
  imp.x = (imp.x + other.x) / 2; imp.z = (imp.z + other.z) / 2; imp.vx = imp.vz = 0;
  imp.form = sizeOf(imp.form); imp.hp = Math.max(1, Math.round(full * whole * left));
  imp.memory.shed = 0; imp.memory.splits = now + PRISM.each * 0.7; imp.memory.angry = 0;
  step.set('gather');
}
/** Where it charges, for the drawing too. */
export const chargeOf = (size: number, reach: number, form = 0) => ({ long: PRISM.long[sizeOf(form)]! * reach, wide: PRISM.wide * size * PRISM.body[sizeOf(form)]! });
