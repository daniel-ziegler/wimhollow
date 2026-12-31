// The Grumblehive: a beehive that got up. It waddles, keeps its distance and flings honey over walls, see honey.ts.
// Someone who stays close can beat it up for a moment, and every hit makes that shorter. Then it swells, drops deep honey
// under itself and scoots off to where it can throw again. Until it can do that once more, it throws at whoever hits it,
// however close. Hits hurt it all the while, but never stop a throw or a swell that has begun.
// In the forest it leaves people alone until one hits it. In a raid it throws at anyone in range.
import { PLAYER_RADIUS, STEP_MS } from '../../config';
import type { Player } from '../../world';
import type { Imp } from '../imps';
import { brewHoney, flingHoney, HONEY, honeyTarget } from '../honey';
import { gardenAt, gardensIn } from '../imps';
import { stun } from '../combat';
import { isScary } from './dread';
import { watch } from './fleecer';
import type { Kind, KindStep } from './kind';
import { isFrom, tierOf, type TierId } from './ranks';
import type { Loose } from './remade';

/** From one throw to the next, how slowly it backs away from someone close, and how long its arm swings before the honey leaves. */
const EVERY = 2800, BACKS = 0.8, LEAVES = 40;
/**
 * What it does about people who crowd it. One person has to be close for `bears` before it swells, and two for half as
 * long. Each hit counts as `hit` more. The honey drops `swells` later, and then it scoots off. After that it can't do so
 * again for `pause`, so that people who catch it can beat it.
 */
export const CROWDED = {
  /** How near counts. A little further than where it backs away from people, so that a step back doesn't calm it. */
  near: 2.7,
  bears: 1200, hit: 500, swells: 800, pause: 5000,
  speed: 5.4, longest: 1700,
  /** It hops off this long before the honey lands, and throws again this long after it stops. */
  hops: 120, throws: 350,
  /** During the pause it throws at someone who hits it, this long after a hit. */
  shakes: 150,
} as const;

/** Its numbers. What only the new version has can be left out. */
export type Hive = Loose<typeof CROWDED> & {
  every?: number;
  /** It throws so many times in a row, by its tier, `apart` from each other: the first at where you are, and the next two each that much further ahead of you. Then it begins again. */
  volley?: { many: Record<TierId, number>; apart: number; damage: number; ahead: number };
  /** From `from` on it plays by these: it throws further apart, so slowly (`flies`) that whoever sees the mark walks out of it, and one shot at you, the next where you are walking to, in turn.
   * Only the first of a row leaves a puddle that stays (`lasts`), so that the ground stays free. Nobody has honey of two of them coming at once, and after each row everyone has `rest` without any. */
  fair?: { from: TierId; every: number; apart: number; flies: number; lasts: number; rest: number; /** What one takes, for the same reason: whoever stays in it has made a mistake. */ damage: number };
  /** A heavy blow while it swells bursts it: it stands there for `dazed`, and honey glues every enemy within `reach` to the spot for `glued`. */
  bursts?: { reach: number; glued: number; dazed: number };
};
export const HIVE: Kind = {
  one: 'Grumblehive', many: 'Grumblehives', some: 'A Grumblehive',
  // Two whole combos with the sword.
  hp: 48, radius: 0.5, target: 0.75, speed: 1.3, stroll: 0.6, sight: 0, lose: 11.5, roam: 11.5, sprout: 750,
  // `pounce` is the throw, and `tired` is while it dips for more honey. It never jumps or bites.
  range: 6, wind: 650, lock: 0, pounce: 350, leap: 0, tired: 1500, bite: 0, damage: 0,
  hurt: 450, dead: 700, temper: Infinity, madPush: 0, killPush: 5, together: 2, tufts: false,
  // Alone, in meadows with flowers.
  forest: { share: 2, group: [1], nearest: 20, alone: 20, glade: true },
  think: thrower(CROWDED), thinksHurt: true, steady: imp => imp.state === 'wind' || imp.state === 'pounce',
};

/** Where it can scoot to: a straight way over open ground, far enough from everyone, with someone to throw at and room around it. */
function wayOut(imp: Imp, { adventure, goal, far }: KindStep): { x: number; z: number } {
  const { land, things, players } = adventure, gardens = gardensIn(things.values()), people = [...players.values()].filter(p => far(p) < 14);
  const open = (x: number, z: number) => land.isFree(x, z, PLAYER_RADIUS + 0.02) && !gardenAt(gardens, { x, z });
  // Under a treetop nobody would see it.
  const oaks = land.map.scenery.filter(s => s.kind === 'oak' && !land.felled.has(s.id) && far(s) < 12);
  let best = { x: imp.x, z: imp.z }, most = -Infinity;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, sin = Math.sin(a), cos = Math.cos(a);
    for (let gone = 0.2; gone <= 6.8; gone += 0.2) {
      const x = imp.x + sin * gone, z = imp.z + cos * gone;
      if (!open(x, z)) break;
      const gaps = people.map(p => Math.hypot(p.x - x, p.z - z)), near = Math.min(HONEY.farthest, ...gaps);
      let room = 0;
      for (let j = 0; j < 8; j++) if (open(x + Math.sin(j * Math.PI / 4) * 1.6, z + Math.cos(j * Math.PI / 4) * 1.6)) room++;
      // Someone right in its way.
      const blocked = people.some(p => { const along = (p.x - imp.x) * sin + (p.z - imp.z) * cos; return along > 0 && along < gone && Math.abs((p.x - imp.x) * cos - (p.z - imp.z) * sin) < 0.6; });
      const score = Math.min(near, 5.5) + room * 0.25 - (blocked ? 1.5 : 0) - (oaks.some(o => Math.hypot(o.x - x, o.z - z) < 3.6) ? 2.5 : 0) - (goal ? Math.max(0, Math.hypot(goal.x - x, goal.z - z) - 4) * 0.4 : 0);
      if (score > most) { most = score; best = { x, z }; }
    }
  }
  return best;
}


/** Until when somebody has honey of a strong one coming, or their rest after it. */
const busy = new WeakMap<Player, number>();
/** What dries at once, so that it still splashes. */
const DRIES = 700;

/** How one with these numbers behaves. */
export function thrower(C: Hive) { return (imp: Imp, step: KindStep): boolean => {
  const { adventure, t, who, goal } = step, { now, players } = adventure, { memory } = imp, fair = C.volley && C.fair && isFrom(C.fair.from, imp.rank) ? C.fair : null;
  const isFree = (p: Player) => now >= (busy.get(p) ?? 0), takes = (p: Player, wind: number) => { if (fair) busy.set(p, now + wind + memory.left! * (fair.apart + LEAVES + 60) + fair.flies + fair.rest); };
  if (C.bursts && imp.state === 'dizzy') {
    if (memory.burst) {
      memory.burst = 0;
      brewHoney(adventure, imp, 0, () => true, step.reach);
      for (const o of step.others) if (o.state !== 'dead' && o.state !== 'sprout' && step.far(o) < C.bursts.reach * step.reach) stun(adventure, o, C.bursts.glued);
    }
    step.slow(12);
    if (t >= C.bursts.dazed) { imp.mad = false; imp.row = 0; memory.borne = 0; memory.ready = now + C.throws; step.set('chase'); }
    return true;
  }
  if (C.volley && who) watch(imp, who);
  /** Whoever hit it, or anyone in range during a raid. */
  const aim = (): Player | null => {
    const near = who && step.far(who);
    return near && near >= HONEY.nearest && near <= HONEY.farthest ? who : goal ? honeyTarget(adventure, imp) : null;
  };
  // Whoever stays close wears its patience down, also by hitting it. It comes back twice as slowly.
  if (who || goal) {
    const crowd = [...players.values()].filter(p => step.may(p) && step.far(p) < C.near).length;
    const hit = imp.provoked > (memory.felt ?? -Infinity);
    if (hit) memory.felt = imp.provoked;
    memory.borne = Math.max(0, (memory.borne ?? 0) + (crowd ? crowd : -0.5) * STEP_MS + (hit ? C.hit : 0));
    if (memory.borne >= C.bears && crowd && now >= (memory.calm ?? 0) && imp.state !== 'swell' && imp.state !== 'scoot' && imp.state !== 'wind' && imp.state !== 'pounce') {
      memory.borne = 0; memory.calm = now + C.swells + C.pause;
      // Nothing staggers it now.
      imp.mad = !C.bursts;
      step.set('swell'); brewHoney(adventure, imp, C.swells, () => imp.hp > 0 && imp.state !== 'dizzy', step.reach);
      return true;
    }
  }
  /** Begins to throw, and says whether it may already: while enough others attack them it waits, and tries again at the next step. */
  const wind = (at: Player): boolean => {
    if (fair && !isFree(at)) return false;
    step.set('wind');
    if (imp.state !== 'wind') return false;
    memory.at = at.id; memory.ready = now + (fair?.every ?? C.every ?? EVERY) / step.haste; memory.left = (C.volley?.many[tierOf(imp.rank)] ?? 1) - 1; memory.nth = 0; imp.dir = step.to(at);
    takes(at, HIVE.wind);
    // An Elite throws at somebody else as well.
    memory.also = 0;
    if (C.volley && isScary(imp)) { const other = [...players.values()].filter(p => p !== at && step.may(p) && isFree(p) && step.far(p) >= HONEY.nearest && step.far(p) <= HONEY.farthest).sort((a, b) => step.far(a) - step.far(b))[0]; if (other) { memory.also = other.id; takes(other, HIVE.wind); } }
    return true;
  };
  switch (imp.state) {
    case 'hurt': {
      // While it can't swell, it throws at whoever beats it.
      if (!who || t < C.shakes || now >= (memory.calm ?? 0) || now < (memory.ready ?? 0) || !step.may(who) || step.far(who) > HONEY.farthest) return false;
      return wind(who);
    }
    case 'swell': {
      step.slow(14);
      if (t < C.swells - C.hops) return true;
      const out = wayOut(imp, step);
      memory.x = out.x; memory.z = out.z; step.set('scoot');
      return true;
    }
    case 'scoot': {
      const out = { x: memory.x!, z: memory.z! };
      if (step.far(out) > 0.35 && t < C.longest) { step.turn(step.to(out), 16); step.go(C.speed, step.to(out)); return true; }
      step.slow(10); imp.mad = false; imp.row = 0; memory.borne = 0; memory.ready = now + C.throws; step.set('chase');
      return true;
    }
    case 'chase': {
      if (!who && !goal) return false;
      const close = [...players.values()].filter(p => step.may(p) && step.far(p) < HONEY.nearest).sort((a, b) => step.far(a) - step.far(b))[0];
      if (close && (goal || close === who)) { step.turn(step.to(close), 6); step.go(BACKS, step.to(close) + Math.PI); return true; }
      const at = aim();
      if (at && now >= (memory.ready ?? 0)) { if (wind(at)) return true; }
      const way = who && !goal ? who : goal!, gap = step.far(way);
      if (gap < 0.15 || (way === who && gap < HONEY.farthest - 1.5)) { if (at) step.turn(step.to(at), 6); step.slow(12); return true; }
      step.turn(step.to(way), 6); step.go(HIVE.speed, imp.facing);
      return true;
    }
    case 'wind': {
      const at = players.get(memory.at ?? -1);
      step.slow(12);
      // They got away. Coming close doesn't stop it any more.
      if (!at || !step.may(at) || step.far(at) > HONEY.farthest + 1.5) { step.set('chase'); return true; }
      step.turn(step.to(at), 10); imp.dir = step.to(at);
      if (t >= (memory.nth && C.volley ? (fair ?? C.volley).apart : HIVE.wind)) { memory.thrown = 0; step.set('pounce'); }
      return true;
    }
    case 'pounce': {
      const at = players.get(memory.at ?? -1);
      step.slow(12);
      if (!memory.thrown && t >= LEAVES) { memory.thrown = 1; if (at) {
        const { volley } = C, nth = memory.nth!, flies = fair?.flies ?? HONEY.flies, ahead = volley ? volley.ahead * (fair ? nth % 2 : nth % 3) * flies / 1000 : 0, harm = step.blow(fair?.damage ?? volley?.damage ?? HONEY.damage), how = fair ? { flies, lasts: nth ? DRIES : fair.lasts } : {};
        flingHoney(adventure, imp, { x: at.x + (memory.vx ?? 0) * ahead, z: at.z + (memory.vz ?? 0) * ahead }, harm, step.reach, how);
        const other = players.get(memory.also || -1);
        if (volley && other && step.may(other) && step.far(other) <= HONEY.farthest + 1.5) flingHoney(adventure, imp, other, harm, step.reach, how);
      } }
      if (memory.left && t >= LEAVES + 60) { memory.left--; memory.nth!++; step.set('wind'); } else if (t >= HIVE.pounce) step.set('tired');
      return true;
    }
    default: return false;
  }
}; }
