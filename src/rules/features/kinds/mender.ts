// The healer imp: a cousin of the thistle imp with a camomile for hair. It never hits anyone. It stays behind its friends, and every few seconds it raises its staff
// and mends the one of them who is hurt the most. Any hit stops that. It mends neither itself nor another healer, and nobody by more than `most` in one fight, so no fight goes on forever.
import { far } from '../../numbers';
import { healed, lights } from '../healer';
import type { Imp } from '../imps';
import { fullHealth, kindOf } from './index';
import type { Kind } from './kind';
import { feelsAll } from './lighter';

/** Distances are in tiles, times in milliseconds. */
export const MENDER = {
  hp: 24, speed: 2.8,
  /** It raises its staff for `raises`, for a friend this near who has at most `hurt` of its health left, and gives back `gives` of its whole health. */
  raises: 1300, reach: 7, hurt: 0.85, gives: 0.2, most: 0.6, again: 6000, rests: 900,
  /** It keeps between these two from whoever it goes for, runs for `runs` at most, and then catches its breath. */
  near: 3.2, far: 6.5, runs: 1200, breath: 1500,
};
const isOver = (o: Imp) => o.state === 'dead' || o.state === 'sprout';

export const MENDER_KIND: Kind = {
  one: 'Healer imp', many: 'Healer imps', some: 'A Healer imp',
  hp: MENDER.hp, radius: 0.36, target: 0.6, speed: MENDER.speed, stroll: 1, sight: 0, lose: 11, roam: 11.5, sprout: 750,
  // It never jumps or bites, and hits always stop it.
  range: 0, wind: 700, lock: 200, pounce: 300, leap: 0, tired: 900, bite: 0, damage: 0,
  hurt: 520, dead: 700, temper: Infinity, madPush: 4, killPush: 7, together: 1, tufts: true,
  // Only in camps, see camps.ts.
  forest: null, takes: feelsAll,
  think(imp, { adventure, t, who, set, slow, turn, go, to, far: gapTo, sees, others, haste }) {
    const { memory } = imp, { now, land, gear } = adventure, left = (o: Imp) => o.hp / fullHealth(kindOf(o), o, gear);
    const needs = (o: Imp, reach: number) => o.kind !== 'mender' && !isOver(o) && !kindOf(o).covered?.(o) && gapTo(o) < reach && left(o) <= MENDER.hurt && (o.mended ?? 0) < MENDER.most;
    switch (imp.state) {
      case 'chase': {
        if (!who) return false;
        const worst = t > 300 && now >= (memory.ready ?? 0) ? [...others].filter(o => needs(o, MENDER.reach) && sees(o)).sort((a, b) => left(a) - left(b))[0] : undefined;
        if (worst) { memory.ready = now + (MENDER.again + MENDER.raises) / haste; memory.for = worst.id; lights(adventure, imp, worst, MENDER.raises / haste); set('swell'); return true; }
        const gap = gapTo(who);
        if (gap < MENDER.near) {
          memory.ran = (memory.ran ?? 0) + 50;
          if (memory.ran >= MENDER.runs) { memory.ran = 0; memory.rest = MENDER.breath; set('tired'); return true; }
          const away = to(who) + Math.PI, clear = (a: number) => [0.6, 1.2, 1.8].every(d => land.isFree(imp.x + Math.sin(a) * d, imp.z + Math.cos(a) * d));
          const way = [0, 0.5, -0.5, 1, -1, 1.5, -1.5].map(a => away + a).find(clear) ?? away;
          turn(way, 14); go(MENDER.speed, way);
          return true;
        }
        memory.ran = Math.max(0, (memory.ran ?? 0) - 25);
        if (gap > MENDER.far || !sees(who)) return false;
        turn(to(who), 8); slow(10);
        return true;
      }
      case 'swell': {
        slow(12);
        const friend = [...others].find(o => o.id === memory.for);
        // It got away, or somebody was quicker.
        if (!friend || isOver(friend) || far(friend, imp) > MENDER.reach + 3) { healed(adventure, imp, null); set('chase'); return true; }
        turn(to(friend), 10);
        if (t * haste < MENDER.raises) return true;
        const full = fullHealth(kindOf(friend), friend, gear), part = Math.max(0, Math.min(MENDER.gives, 1 - left(friend), MENDER.most - (friend.mended ?? 0)));
        friend.hp = Math.min(full, Math.round((friend.hp + full * part) * 10) / 10); friend.mended = (friend.mended ?? 0) + part;
        healed(adventure, imp, friend);
        memory.rest = MENDER.rests; set('tired');
        return true;
      }
      case 'tired': slow(9); if (t >= (memory.rest ?? MENDER.rests)) set('chase'); return true;
      default: return false;
    }
  },
};
