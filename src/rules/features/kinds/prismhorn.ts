// The Prismhorn, the rare one of the mountain: a round cut gem in stubby boots of stone, with one long horn of crystal, that plays a shell game.
// Again and again it shines and breaks up into several that look just like it. They run around each other, and then charge one after the other. Only one of them is real.
// Hit the real one, and the others shatter and it is dizzy for a while. Hit a wrong one, and that bursts into splinters and gives the real one some health back.
// The real one shines warm for a moment as they come apart, and a little whenever it lowers its horn. So people keep an eye on it.
import type { Imp } from '../imps';
import { soonAt, follow } from './aim';
import { prowlers } from './cub';
import type { Kind, KindStep } from './kind';
import { isFrom, tierOf, type TierId } from './ranks';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. A walk is 4.4. */
export const PRISM = {
  hp: 96, near: 9, speed: 4.2,
  /** It lowers its horn for `wind` and doesn't turn for the last `lock`. Then it runs `long` tiles in `run`. copied: what a wrong one does of that. */
  wind: 780, lock: 220, long: 7.4, run: 390, wide: 0.6, damage: 21, copied: 0.5, push: 1.8, rest: 1050, from: 6,
  /** A second charge right after the first, only this long in the coming, from Elite on. */
  again: 460,
  /** It shines for `shines`, and they fly apart for `parts`, `thrown` tiles a second fast. Then they run around whoever it is after for `mixes`, this far away. */
  first: 3200, shines: 750, parts: 480, thrown: 7.5, mixes: 2600, around: 3.6, quick: 6.4,
  copies: { grunt: 2, scrapper: 2, veteran: 2, elite: 3, master: 3, champion: 4 } satisfies Record<TierId, number>,
  /** From one charge of any of them to the next. lasts: the wrong ones fade by themselves after this long, and it does it again after `each`. */
  turns: 620, lasts: 15000, each: 7500,
  /** A wrong one bursts after `bursts`, this far around, and the real one gets this part of its health back, at most `most` in one fight. */
  bursts: 480, splinters: 1.7, hurts: 9, mends: 0.05, most: 0.6,
  /** The real one, once it is found: so long, and hits do this much more. */
  dizzy: 2700, open: 1.45,
};
/** `form`: which one it is. */
export const REAL = 0, COPY = 1;

export const PRISMHORN: Kind = {
  one: 'Prismhorn', many: 'Prismhorns', some: 'A Prismhorn',
  get hp() { return PRISM.hp; }, get damage() { return PRISM.damage; }, get speed() { return PRISM.speed; }, get tired() { return PRISM.rest; },
  radius: 0.42, target: 0.72, stroll: 1.2, sight: 0, lose: 14, roam: 18, sprout: 700,
  range: 5, wind: PRISM.wind, lock: PRISM.lock, pounce: PRISM.run, leap: PRISM.long, bite: 0.6,
  hurt: 240, dead: 700, temper: Infinity, madPush: 0, killPush: 3, together: 4, tufts: false,
  // Only in the combat lab until Tobias has tried it.
  forest: null,
  form: REAL, extra: ({ form }) => form === COPY, covered: ({ form }) => form === COPY,
  steady: imp => imp.state === 'peel' || imp.state === 'tumble' || imp.state === 'brace',
  takes: ({ form, state }, _angle, hit) => (form === COPY ? 0 : hit.damage * (state === 'dizzy' ? PRISM.open : 1)),
  // Whoever is found out stops at once. Alone it goes on with what it was doing.
  struck: (imp, _angle, was) => (imp.form === COPY ? 'brace' : imp.memory.many && was !== 'dizzy' ? 'dizzy' : true),
  think,
};

function think(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal, set, slow, turn, go, to, far, sees } = step, { now } = adventure, { memory } = imp, { prey } = prowlers(step, PRISM.near), copy = imp.form === COPY;
  const real = copy ? step.kin.find(o => o.form === REAL) : imp, copies = copy ? 0 : step.kin.length;
  if (copy) {
    if (!real || real.state === 'idle' || real.returning || real.state === 'dizzy' || (now >= memory.fades! && imp.state !== 'brace')) { imp.vx = imp.vz = 0; set('dead'); return true; }
    // It looks as healthy as the real one, or people would see it at its bar.
    imp.hp = real.hp;
  } else if (memory.many && !copies && imp.state !== 'tumble') { memory.many = 0; memory.splits = now + PRISM.each; }
  follow(imp, who);
  switch (imp.state) {
    case 'idle': {
      const seen = prey();
      if (!seen) return false;
      imp.target = seen.id; memory.splits = now + PRISM.first; set('chase');
      return true;
    }
    case 'peel':
      slow(12);
      if (t >= PRISM.shines) part(imp, step);
      return true;
    case 'tumble': slow(4); if (t >= PRISM.parts) { memory.mixed = now + PRISM.mixes; set('chase'); } return true;
    // A wrong one, about to burst.
    case 'brace':
      slow(12);
      if (t >= PRISM.bursts) {
        for (const p of adventure.players.values()) if (far(p) < PRISM.splinters * step.reach && step.may(p) && sees(p)) step.hurt(p, PRISM.hurts, 1.2);
        if (real && (real.mended ?? 0) < PRISM.most) { const more = Math.min(step.full * PRISM.mends, step.full - real.hp); real.hp = Math.round((real.hp + Math.max(0, more)) * 10) / 10; real.mended = (real.mended ?? 0) + PRISM.mends; }
        imp.vx = imp.vz = 0; set('dead');
      }
      return true;
    case 'dizzy': slow(8); if (t >= PRISM.dizzy) { memory.many = 0; memory.splits = now + PRISM.each; set('chase'); } return true;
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
      const { long, wide } = chargeOf(step.size, step.reach), speed = long / PRISM.run * 1000;
      imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
      for (const p of adventure.players.values()) if (memory[`cut${p.id}`] !== imp.since && far(p) < wide + 0.12 && step.may(p) && sees(p)) { memory[`cut${p.id}`] = imp.since; step.hurt(p, PRISM.damage * (copy ? PRISM.copied : 1), PRISM.push); }
      return true;
    }
    case 'tired': slow(9); if (t >= PRISM.rest) set('chase'); return true;
    case 'chase': {
      if (!who) {
        if (copy) { imp.target = real!.target; slow(8); return true; }
        if (memory.angry) { memory.angry = 0; imp.target = null; if (!goal) set('idle'); return true; }
        const seen = t > 150 ? prey() : null;
        if (seen) imp.target = seen.id;
        return seen !== null;
      }
      memory.angry = 1; memory.splits ||= now + PRISM.first;
      if (!sees(who)) return false;
      const gap = far(who), together = copy || copies > 0;
      if (!together) {
        if (now >= memory.splits && gap < 7.5) { set('peel'); return true; }
        turn(to(who), 10);
        if (gap < PRISM.from) { if (t > 350) { imp.mad = false; imp.dir = to(who); set('wind'); } if ((imp.state as string) === 'chase') go(gap < 2.5 ? 2.6 : 1.8, to(who) + (imp.id % 2 ? 1.9 : -1.9)); } else go(PRISM.speed, to(who));
        return true;
      }
      // Around people, half of them one way and half the other, so that they cross each other.
      const side = imp.id % 2 ? 1 : -1, a = to(who), near = PRISM.around + 0.5 * Math.sin(now / 420 + imp.id * 2), way = a + side * (Math.PI / 2 - Math.max(-0.9, Math.min(0.9, (gap - near) * 0.7))), mixed = now >= memory.mixed!;
      turn(mixed ? a : way, 12); go(mixed ? PRISM.speed : PRISM.quick, way);
      // They take turns. Whoever charges tells the others when the next one may.
      const next = Math.max(real!.memory.turn ?? 0, 0);
      if (mixed && t > 300 && now >= next && gap < PRISM.from + 0.5) { imp.mad = false; imp.dir = a; set('wind'); if ((imp.state as string) === 'wind') real!.memory.turn = now + PRISM.turns; }
      return true;
    }
    default: return false;
  }
}

/** They fly apart to all sides, and the real one is any of them. */
function part(imp: Imp, step: KindStep) {
  const { now } = step.adventure, { memory } = imp, many = PRISM.copies[tierOf(imp.rank)], from = step.adventure.random() * Math.PI * 2, all: Imp[] = [imp];
  for (let i = 0; i < many; i++) {
    const other = step.split(COPY);
    if (!other) break;
    other.hp = imp.hp; other.facing = imp.facing; other.memory.fades = now + PRISM.lasts; other.memory.mixed = now + PRISM.parts + PRISM.mixes; all.push(other);
  }
  all.forEach((one, i) => { const a = from + i / all.length * Math.PI * 2; one.vx = Math.sin(a) * PRISM.thrown; one.vz = Math.cos(a) * PRISM.thrown; });
  memory.many = all.length > 1 ? 1 : 0; memory.turn = 0; memory.splits = now + PRISM.each;
  step.set('tumble');
}
/** Where it charges, for the drawing too. */
export const chargeOf = (size: number, reach: number) => ({ long: PRISM.long * reach, wide: PRISM.wide * size });
export const splintersOf = (reach: number) => PRISM.splinters * reach;
