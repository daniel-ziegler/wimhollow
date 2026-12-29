// The Bellstilt: a bellflower on three stilts. It walks round walls, trees and people, and shoots petals that
// poison. To whoever comes close it drops a cloud of poison where it stands. It never jumps at anyone.
import { BELLSTILT, cloudsIn, dropCloud, followCaster, shootPetal, tell } from '../bellstilt-cloud';
import type { Imp } from '../imps';
import type { Kind, KindStep } from './kind';
import { moreOf } from './more';
import { wayRound } from './roomy';

const { hp, radius, target, speed, stroll, room, sight, lose, range, again, tired, away, cloud, petal } = BELLSTILT;

function walk(imp: Imp, { adventure, go, turn }: KindStep, angle: number, gap: number, fast: number, face: number | null) {
  const way = wayRound(adventure.land, imp, angle, gap, room, imp.memory.side ?? 0);
  imp.memory.side = way.side;
  turn(face ?? way.angle, 5);
  go(fast, way.angle);
}

export const BELLSTILT_KIND: Kind = {
  one: 'Bellstilt', many: 'Bellstilts', some: 'A Bellstilt',
  hp, radius, room, target, speed, stroll, sight, lose, roam: 14, sprout: 900,
  // It has no jump, so `leap` and `bite` are 0.
  range, wind: cloud.warns, lock: 0, pounce: 300, leap: 0, tired, bite: 0, damage: 0,
  hurt: 420, dead: 700, temper: 3, madPush: 3, killPush: 3, together: 2, tufts: false,
  // It lives in the Mushroom Hollow alone, never leaves it, and takes no part in raids. Never beside Whirligills or a Totterstack, which are too much together with it.
  forest: null, staysInHollow: true, hollow: { share: 2, group: [1], nearest: 0, alone: 50, shuns: ['whirl', 'totter'] },
  think: (imp, step) => today(imp, step),
};

/** Between two petals that fly at once, in radians. How much later a cloud under somebody opens than its own, and how big it is next to that. */
const FAN = 0.3, LATER = 450, UNDER = 0.7;
/** What its new version changes: the time between two clouds, what a petal does, and that it can be felled. */
export interface Stilts { again: number; petal: number; lies?: number; safe?: number }
export const stilted = (own: Stilts) => function think(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal, set, slow, turn, to, far, sees } = step, { now } = adventure, { memory } = imp;
  // Back on its feet for long enough: it can be felled again.
  if (memory.felled && memory.stands && now >= memory.stands) memory.felled = memory.stands = 0;
  switch (imp.state) {
    case 'chase': {
      const at = who ?? goal;
      if (!at) return false;
      const gap = far(at), ready = now >= (memory.next ?? 0);
      if (ready && gap < range && sees(at)) { slow(12); set('wind'); return true; }
      // Only at people: whatever else it is sent to can't be poisoned.
      if (who) {
        memory.shot ??= now + petal.first;
        // A hit while it aimed made it miss its moment, so it aims again.
        if (memory.aims && now > memory.shot + 100) { memory.aims = 0; memory.shot = now + petal.aims; }
        if (!memory.aims && now >= memory.shot - petal.aims && gap < petal.range && adventure.land.canShoot(imp, who, 0.05)) {
          memory.aims = 1; memory.aimX = who.x; memory.aimZ = who.z; memory.shot = Math.max(memory.shot, now + petal.aims);
          tell(adventure, { t: 'aims', by: imp.id });
        }
        if (memory.aims) {
          const spot = { x: memory.aimX!, z: memory.aimZ! };
          slow(12); turn(to(spot), 9);
          if (now >= memory.shot) { memory.aims = 0; memory.shot = now + petal.every / step.haste; for (let i = 0; i <= moreOf('petals', imp.rank); i++) { const a = to(spot) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * FAN; shootPetal(adventure, imp, { x: imp.x + Math.sin(a), z: imp.z + Math.cos(a) }, step.blow(own.petal)); } }
          return true;
        }
      } else { delete memory.shot; memory.aims = 0; }
      // Between two clouds it keeps its distance, and always looks at whoever it goes for.
      if (!ready && gap < away) walk(imp, step, to(at) + Math.PI, 1, speed, to(at));
      else if (!ready && gap < away + 0.4) { slow(8); turn(to(at), 5); }
      else walk(imp, step, to(at), gap, speed, who && gap < petal.range ? to(at) : null);
      return true;
    }
    case 'wind': {
      slow(12);
      if (memory.dropped !== imp.since) {
        // Too many hits in a row bring it here by itself. Without a cloud ready it only gets away.
        if (now < (memory.next ?? 0)) { imp.row = 0; imp.mad = false; set('chase'); return true; }
        const at = who ?? goal, close = at !== null && far(at) < cloud.near;
        memory.dropped = imp.since; memory.firm = 0; memory.began = now; memory.opens = dropCloud(adventure, imp.x, imp.z, imp, (close && !memory.felled ? cloud.rushed : cloud.warns) / step.haste, step.blow(cloud.damage), step.reach).opens; memory.next = now + own.again;
        // A higher one makes whoever it goes for move too.
        if (who && moreOf('clouds', imp.rank)) dropCloud(adventure, who.x, who.z, imp, (cloud.warns + LATER) / step.haste, step.blow(cloud.damage), step.reach * UNDER);
      }
      // Only a blow right at the start stops it.
      if (now >= memory.began! + (memory.opens! - memory.began!) * cloud.stops) { if (own.lies) memory.firm = 1; else imp.mad = true; }
      if (now >= memory.opens!) { const mine = cloudsIn(adventure).all.find(c => c.by === imp && c.opens === memory.opens); if (mine) followCaster(adventure, mine); set('pounce'); }
      return true;
    }
    case 'pounce': slow(12); if (t >= 300) { imp.mad = false; imp.row = 0; set('tired'); } return true;
    // Its bell lies on the ground.
    case 'topple':
      slow(12);
      if (t < (own.lies ?? 0)) return true;
      imp.row = 0; imp.mad = false; memory.stands = now + (own.safe ?? 0);
      // It gets up in a cloud, which nothing stops. It takes its time with that one, because people are right beside it.
      if (who && own.lies) { memory.next = now; set('wind'); } else { memory.next = Math.max(memory.next ?? 0, now + BELLSTILT.retry); set('chase'); }
      return true;
    default: return false;
  }
};
const today = stilted({ again, petal: BELLSTILT.poison.damage });
