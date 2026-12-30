// The Barkguard, a rare one of the forest for two people: an old stump that carries a great shield of bark in front of it and turns to whoever it is after.
// Hits on the shield do next to nothing, and those in its soft back a lot. So one keeps its attention while the other goes around it.
// Someone alone gets behind it too, but only for a moment: when it has slammed its shield down, or run past.
import type { Imp } from '../imps';
import { prowlers } from './cub';
import { inFan, type Kind, type KindStep } from './kind';
import { isFrom, tierOf, type TierId } from './ranks';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. A walk is 4.4. */
export const BARK = {
  hp: 120, near: 8, speed: 2.7,
  /** So far to each side of where it looks its shield covers it, in radians, and hits do this part of their damage there. behind: what they do from anywhere else. */
  covers: 1.25, front: 0.07, behind: 1.5,
  /** How fast it turns, in radians a second. Someone right beside it who runs around it is a little faster. */
  turns: { grunt: 2.2, scrapper: 2.3, veteran: 2.5, elite: 2.75, master: 2.9, champion: 3 } satisfies Record<TierId, number>,
  /** It lifts its shield for `wind` and hardly turns while it does, then slams it down in front of it, and is stuck for `rest`. */
  slam: { from: 2.1, wind: 820, slow: 0.35, long: 2.7, arc: 0.85, down: 160, damage: 20, push: 2.2 }, rest: 950,
  /** From Veteran on it runs people over who keep away: so far, so fast, and it is out of breath for `rest` after that. */
  rush: { from: 3.4, far: 7, wind: 760, lock: 200, long: 6.6, run: 560, wide: 0.78, damage: 17, push: 2.6, rest: 1150 },
  rushes: { grunt: Infinity, scrapper: Infinity, veteran: 6000, elite: 4200, master: 3600, champion: 3000 } satisfies Record<TierId, number>,
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Whether a blow that goes this way lands on its shield. */
export const isShielded = (facing: number, angle: number) => Math.abs(wrap(angle + Math.PI - facing)) < BARK.covers;

export const BARKGUARD: Kind = {
  one: 'Barkguard', many: 'Barkguards', some: 'A Barkguard',
  get hp() { return BARK.hp; }, get damage() { return BARK.slam.damage; }, get speed() { return BARK.speed; }, get tired() { return BARK.rest; },
  radius: 0.52, target: 0.85, stroll: 0.9, sight: 0, lose: 13, roam: 16, sprout: 750,
  range: 2.1, wind: BARK.slam.wind, lock: 0, pounce: BARK.rush.run, leap: BARK.rush.long, bite: 0.8,
  hurt: 260, dead: 800, temper: Infinity, madPush: 0, killPush: 2, together: 1, tufts: false, opens: true,
  // Only in the combat lab until Tobias has tried it.
  forest: null,
  steady: () => true, struck: () => true,
  takes: ({ facing }, angle, hit) => hit.damage * (isShielded(facing, angle) ? BARK.front : BARK.behind),
  think,
};

function think(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal, set, slow, go, to, far, sees } = step, { now } = adventure, { memory } = imp, { prey } = prowlers(step, BARK.near), tier = tierOf(imp.rank), R = BARK.rush, S = BARK.slam;
  /** Turns by no more than it can. Returns how far it still has to. */
  const face = (at: { x: number; z: number }, part = 1) => { const off = wrap(to(at) - imp.facing), most = BARK.turns[tier] * part * 0.05; imp.facing += Math.max(-most, Math.min(most, off)); return Math.abs(wrap(to(at) - imp.facing)); };
  switch (imp.state) {
    case 'idle': {
      const seen = prey();
      if (!seen) return false;
      imp.target = seen.id; memory.rushes = now + 2500; set('chase');
      return true;
    }
    case 'wind':
      slow(12);
      if (who) face(who, S.slow);
      imp.dir = imp.facing;
      if (t >= S.wind) set('slash');
      return true;
    case 'slash': {
      slow(14); imp.facing = imp.dir;
      const fan = slamOf(step.reach);
      if (memory.slammed !== imp.since && t >= S.down * 0.5) {
        memory.slammed = imp.since;
        for (const p of adventure.players.values()) if (inFan(imp, imp.dir, fan, p) && step.may(p) && sees(p)) step.hurt(p, S.damage, S.push);
      }
      if (t >= S.down) { memory.rests = BARK.rest; set('tired'); }
      return true;
    }
    case 'crouch':
      slow(12);
      if (who && t < R.wind - R.lock) face(who, 1.6);
      imp.dir = imp.facing;
      if (t >= R.wind) set('spring');
      return true;
    case 'spring': {
      if (t >= R.run) { imp.vx *= 0.2; imp.vz *= 0.2; memory.rests = R.rest; set('tired'); return true; }
      const { long, wide } = rushOf(step.size, step.reach), speed = long / R.run * 1000;
      imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed; imp.facing = imp.dir;
      for (const p of adventure.players.values()) if (memory[`cut${p.id}`] !== imp.since && far(p) < wide + 0.1 && step.may(p) && sees(p)) { memory[`cut${p.id}`] = imp.since; step.hurt(p, R.damage, R.push); }
      return true;
    }
    // Stuck, or out of breath: nobody has to run around it now.
    case 'tired': slow(10); if (t >= (memory.rests ?? BARK.rest)) set('chase'); return true;
    case 'chase': {
      if (!who) {
        if (memory.angry) { memory.angry = 0; imp.target = null; if (!goal) set('idle'); return true; }
        const seen = t > 150 ? prey() : null;
        if (seen) imp.target = seen.id;
        return seen !== null;
      }
      memory.angry = 1; memory.rushes ||= now + 2500;
      if (!sees(who)) return false;
      const off = face(who), gap = far(who);
      if (off < 0.5 && t > 250) {
        if (gap < S.from * step.reach) { set('wind'); if ((imp.state as string) === 'wind') return true; }
        else if (isFrom('veteran', imp.rank) && gap > R.from && gap < R.far * step.reach && now >= memory.rushes) { set('crouch'); if ((imp.state as string) === 'crouch') { memory.rushes = now + BARK.rushes[tier]; return true; } }
      }
      // It only walks where it looks, so that its back never comes first.
      if (gap > S.from * 0.8) go(BARK.speed * (off < 1 ? 1 : 0.3), imp.facing); else slow(8);
      return true;
    }
    default: return false;
  }
}
/** Where it hits, for the drawing too. */
export const slamOf = (reach: number) => ({ far: BARK.slam.long * reach, arc: BARK.slam.arc });
export const rushOf = (size: number, reach: number) => ({ long: BARK.rush.long * reach, wide: BARK.rush.wide * size });
