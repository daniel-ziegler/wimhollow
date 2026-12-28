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
import type { Kind, KindStep } from './kind';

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

export const HIVE: Kind = {
  one: 'Grumblehive', many: 'Grumblehives', some: 'A Grumblehive',
  // Two whole combos with the sword.
  hp: 48, radius: 0.5, target: 0.7, speed: 1.3, stroll: 0.6, sight: 0, lose: 11.5, roam: 11.5, sprout: 750,
  // `pounce` is the throw, and `tired` is while it dips for more honey. It never jumps or bites.
  range: 6, wind: 650, lock: 0, pounce: 350, leap: 0, tired: 1500, bite: 0, damage: 0,
  hurt: 450, dead: 700, temper: Infinity, madPush: 0, killPush: 5, together: 2, tufts: false,
  // Alone, in meadows with flowers.
  forest: { share: 2, group: [1], nearest: 20, alone: 20, glade: true },
  think, thinksHurt: true, steady: imp => imp.state === 'wind' || imp.state === 'pounce',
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


function think(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal } = step, { now, players } = adventure, { memory } = imp;
  /** Whoever hit it, or anyone in range during a raid. */
  const aim = (): Player | null => {
    const near = who && step.far(who);
    return near && near >= HONEY.nearest && near <= HONEY.farthest ? who : goal ? honeyTarget(adventure, imp) : null;
  };
  // Whoever stays close wears its patience down, also by hitting it. It comes back twice as slowly.
  if (who || goal) {
    const crowd = [...players.values()].filter(p => step.may(p) && step.far(p) < CROWDED.near).length;
    const hit = imp.provoked > (memory.felt ?? -Infinity);
    if (hit) memory.felt = imp.provoked;
    memory.borne = Math.max(0, (memory.borne ?? 0) + (crowd ? crowd : -0.5) * STEP_MS + (hit ? CROWDED.hit : 0));
    if (memory.borne >= CROWDED.bears && crowd && now >= (memory.calm ?? 0) && imp.state !== 'swell' && imp.state !== 'scoot' && imp.state !== 'wind' && imp.state !== 'pounce') {
      memory.borne = 0; memory.calm = now + CROWDED.swells + CROWDED.pause;
      // Nothing staggers it now.
      imp.mad = true;
      step.set('swell'); brewHoney(adventure, imp, CROWDED.swells, () => imp.hp > 0, step.reach);
      return true;
    }
  }
  const wind = (at: Player) => { memory.at = at.id; memory.ready = now + EVERY / step.haste; imp.dir = step.to(at); step.set('wind'); };
  switch (imp.state) {
    case 'hurt': {
      // While it can't swell, it throws at whoever beats it.
      if (!who || t < CROWDED.shakes || now >= (memory.calm ?? 0) || now < (memory.ready ?? 0) || !step.may(who) || step.far(who) > HONEY.farthest) return false;
      wind(who);
      return true;
    }
    case 'swell': {
      step.slow(14);
      if (t < CROWDED.swells - CROWDED.hops) return true;
      const out = wayOut(imp, step);
      memory.x = out.x; memory.z = out.z; step.set('scoot');
      return true;
    }
    case 'scoot': {
      const out = { x: memory.x!, z: memory.z! };
      if (step.far(out) > 0.35 && t < CROWDED.longest) { step.turn(step.to(out), 16); step.go(CROWDED.speed, step.to(out)); return true; }
      step.slow(10); imp.mad = false; imp.row = 0; memory.borne = 0; memory.ready = now + CROWDED.throws; step.set('chase');
      return true;
    }
    case 'chase': {
      if (!who && !goal) return false;
      const close = [...players.values()].filter(p => step.may(p) && step.far(p) < HONEY.nearest).sort((a, b) => step.far(a) - step.far(b))[0];
      if (close && (goal || close === who)) { step.turn(step.to(close), 6); step.go(BACKS, step.to(close) + Math.PI); return true; }
      const at = aim();
      if (at && now >= (memory.ready ?? 0)) { wind(at); return true; }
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
      if (t >= HIVE.wind) { memory.thrown = 0; step.set('pounce'); }
      return true;
    }
    case 'pounce': {
      const at = players.get(memory.at ?? -1);
      step.slow(12);
      if (!memory.thrown && t >= LEAVES) { memory.thrown = 1; if (at) flingHoney(adventure, imp, at, step.blow(HONEY.damage), step.reach); }
      if (t >= HIVE.pounce) step.set('tired');
      return true;
    }
    default: return false;
  }
}
