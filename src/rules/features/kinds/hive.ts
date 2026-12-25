// The Grumblehive: a beehive that got up. It waddles, keeps its distance and flings honey over walls, see honey.ts.
// Up close it is helpless. In the forest it leaves people alone until one hits it. In a raid it throws at anyone in range.
import type { Player } from '../../world';
import type { Imp } from '../imps';
import { flingHoney, HONEY, honeyTarget } from '../honey';
import type { Kind, KindStep } from './kind';

/** From one throw to the next, how slowly it backs away from someone close, and how long its arm swings before the honey leaves. */
const EVERY = 2800, BACKS = 0.8, LEAVES = 40;

export const HIVE: Kind = {
  one: 'Grumblehive', many: 'Grumblehives', some: 'A Grumblehive',
  hp: 17, radius: 0.5, target: 0.7, speed: 1.3, stroll: 0.6, sight: 0, lose: 10, sprout: 750,
  // `pounce` is the throw, and `tired` is while it dips for more honey. It never jumps or bites.
  range: 6, wind: 650, lock: 0, pounce: 350, leap: 0, tired: 1500, bite: 0, damage: 0,
  hurt: 450, dead: 700, temper: Infinity, madPush: 0, killPush: 5, together: 2, tufts: false,
  forest: { wild: 1, more: 0, nearest: 13, farthest: 22, fromPeople: 8 },
  think,
};

function think(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal } = step, { now, players } = adventure, { memory } = imp;
  /** Whoever hit it, or anyone in range during a raid. */
  const aim = (): Player | null => {
    const near = who && step.far(who);
    return near && near >= HONEY.nearest && near <= HONEY.farthest ? who : goal ? honeyTarget(adventure, imp) : null;
  };
  switch (imp.state) {
    case 'chase': {
      if (!who && !goal) return false;
      const close = [...players.values()].filter(p => step.may(p) && step.far(p) < HONEY.nearest).sort((a, b) => step.far(a) - step.far(b))[0];
      if (close && (goal || close === who)) { step.turn(step.to(close), 6); step.go(BACKS, step.to(close) + Math.PI); return true; }
      const at = aim();
      if (at && now >= (memory.ready ?? 0)) { memory.at = at.id; memory.ready = now + EVERY; imp.dir = step.to(at); step.set('wind'); return true; }
      const way = who && !goal ? who : goal!, gap = step.far(way);
      if (gap < 0.15 || (way === who && gap < HONEY.farthest - 1.5)) { if (at) step.turn(step.to(at), 6); step.slow(12); return true; }
      step.turn(step.to(way), 6); step.go(HIVE.speed, imp.facing);
      return true;
    }
    case 'wind': {
      const at = players.get(memory.at ?? -1);
      step.slow(12);
      // They got away, or came too close to throw at.
      if (!at || !step.may(at) || step.far(at) < HONEY.nearest || step.far(at) > HONEY.farthest + 1.5) { step.set('chase'); return true; }
      step.turn(step.to(at), 10); imp.dir = step.to(at);
      if (t >= HIVE.wind) { memory.thrown = 0; step.set('pounce'); }
      return true;
    }
    case 'pounce': {
      const at = players.get(memory.at ?? -1);
      step.slow(12);
      if (!memory.thrown && t >= LEAVES) { memory.thrown = 1; if (at) flingHoney(adventure, imp, at); }
      if (t >= HIVE.pounce) step.set('tired');
      return true;
    }
    default: return false;
  }
}
