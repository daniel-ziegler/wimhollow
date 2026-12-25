// The Bellstilt: a bellflower on three stilts. It walks round walls, trees and people, and drops a cloud of poison where it
// stands. That is its only attack: it never jumps at anyone.
import { BELLSTILT, dropCloud } from '../bellstilt-cloud';
import type { Imp } from '../imps';
import type { Kind, KindStep } from './kind';
import { wayRound } from './roomy';

const { hp, radius, target, speed, stroll, room, sight, lose, range, again, tired, away, cloud } = BELLSTILT;

function walk(imp: Imp, { adventure, go, turn }: KindStep, angle: number, gap: number, fast: number, face: number | null) {
  const way = wayRound(adventure.land, imp, angle, gap, room, imp.memory.side ?? 0);
  imp.memory.side = way.side;
  turn(face ?? way.angle, 5);
  go(fast, way.angle);
}

export const BELLSTILT_KIND: Kind = {
  one: 'Bellstilt', many: 'Bellstilts', some: 'A Bellstilt',
  hp, radius, room, target, speed, stroll, sight, lose, sprout: 900,
  // It has no jump, so `leap` and `bite` are 0.
  range, wind: cloud.warns, lock: 0, pounce: 300, leap: 0, tired, bite: 0, damage: 0,
  hurt: 420, dead: 700, temper: 3, madPush: 3, killPush: 3, together: 2, tufts: false,
  // It lives in the forest only, and takes no part in raids.
  forest: { wild: 2, more: 0.5, nearest: 12, farthest: 24, fromPeople: 9 },
  think(imp, step) {
    const { adventure, t, who, goal, set, slow, turn, to, far, sees } = step, { now } = adventure, { memory } = imp;
    switch (imp.state) {
      case 'chase': {
        const at = who ?? goal;
        if (!at) return false;
        const gap = far(at), ready = now >= (memory.next ?? 0);
        if (ready && gap < range && sees(at)) { slow(12); set('wind'); return true; }
        // Between two clouds it keeps its distance, and always looks at whoever it goes for.
        if (!ready && gap < away) walk(imp, step, to(at) + Math.PI, 1, speed, to(at));
        else if (!ready && gap < away + 0.4) { slow(8); turn(to(at), 5); }
        else walk(imp, step, to(at), gap, speed, null);
        return true;
      }
      case 'wind': {
        slow(12);
        // Also when it starts by itself, after too many hits in a row.
        if (memory.dropped !== imp.since) { memory.dropped = imp.since; memory.opens = dropCloud(adventure, imp.x, imp.z, imp).opens; memory.next = now + again; }
        if (now >= memory.opens!) set('pounce');
        return true;
      }
      case 'pounce': slow(12); if (t >= 300) set('tired'); return true;
      default: return false;
    }
  },
};
