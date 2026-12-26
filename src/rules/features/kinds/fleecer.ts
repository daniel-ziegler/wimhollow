// The Fleecer: a wolf in a sheep's coat, from the mountain. It trots around you, crouches, and springs to one side of you and
// then to the other. Its coat soaks up small hits. A heavy one, fire, or a stone in its way takes the coat off. Then it is
// embarrassed and easy to hurt, until it has put the coat back on.
import { coatOf, dropCoat, stoneAt, takeCoat, takeTurn, tell } from '../crag-stones';
import type { Imp } from '../imps';
import { isHeavy, type Kind, type KindStep } from './kind';
import { round as tidy } from '../../numbers';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const FLEECE = {
  /** What a small hit still does through the coat, as a share. */
  soaks: 0.5,
  /** It trots around you this far away, and springs after `waits` to `waits + more`. */
  around: 3.7, trot: 4, waits: 1300, more: 1100,
  zigzag: {
    /** It crouches, and for the last `lock` of that the two places stay where they are. */
    crouch: 950, lock: 430,
    /** Each spring, and the moment on the ground between them. */
    spring: 340, between: 240,
    /** The first is this far to one side of you. The second is to the other side, and a little behind you. */
    side: 0.75, other: 0.85, behind: 0.45,
    radius: 1.25, damage: 20, push: 0.9, pants: 1150,
  },
  /** One bite at whoever stays in front of it. */
  snap: { from: 1.75, warns: 460, bites: 240, reach: 1.9, arc: 0.75, damage: 20, push: 0.8, again: 2200 },
  /** Without its coat: how long it is startled, how fast it runs, for how long at least, and how long it takes to put it back on. */
  bare: { startled: 850, speed: 3.7, runs: 3600, keeps: 3.2, dress: 950, flies: 2.1 },
} as const;
/** What `form` says. */
export const COAT = 1, BARE = 0;

const TAU = Math.PI * 2, wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

export const FLEECER: Kind = {
  one: 'Fleecer', many: 'Fleecers', some: 'A Fleecer',
  hp: 170, radius: 0.45, target: 0.75, speed: 3.6, stroll: 0.8, sight: 7.5, lose: 14, roam: 10, sprout: 600,
  // Its attacks are its own, so `leap` and `bite` are 0.
  range: FLEECE.around, wind: FLEECE.zigzag.crouch, lock: FLEECE.zigzag.lock, pounce: FLEECE.zigzag.spring, leap: 0, tired: FLEECE.zigzag.pants, bite: 0, damage: FLEECE.zigzag.damage,
  hurt: 280, dead: 800, temper: Infinity, madPush: 0, killPush: 6, together: 1, tufts: false,
  forest: null, mountain: { share: 1, group: [1], nearest: 0 }, form: COAT,
  takes: ({ form }, _angle, hit) => (form === COAT && !isHeavy(hit) ? Math.ceil(hit.damage * FLEECE.soaks) : hit.damage),
  struck: (imp, angle, was, hit) => {
    const { memory } = imp;
    if (imp.form === COAT) {
      if (!isHeavy(hit)) return true;
      imp.form = BARE; memory.off = angle;
      return 'peel';
    }
    if (was === 'peel') return true;
    // Every third hit it slips away, so that nobody can hold it in place.
    memory.sore = (memory.sore ?? 0) + 1;
    if (memory.sore % 3 === 0) return true;
    return null;
  },
  think,
};

function peel(imp: Imp, step: KindStep) { imp.form = BARE; imp.memory.off = imp.dir + Math.PI; step.set('peel'); }

/** Flies towards a place, to be there when the time is up. Returns whether something was in its way. */
function spring(imp: Imp, { adventure, t }: KindStep, to: { x: number; z: number }): boolean {
  const left = Math.max(50, FLEECE.zigzag.spring - t), dx = to.x - imp.x, dz = to.z - imp.z, gap = Math.hypot(dx, dz);
  if (gap > 0.4 && t > 0) {
    const ahead = { x: imp.x + dx / gap * 0.45, z: imp.z + dz / gap * 0.45 };
    if (stoneAt(adventure, ahead, 0.1) || !adventure.land.isFree(ahead.x, ahead.z, 0.1)) return true;
  }
  imp.vx = dx / left * 1000; imp.vz = dz / left * 1000;
  if (gap > 0.1) imp.facing = imp.dir = Math.atan2(dx, dz);
  return false;
}
function land(imp: Imp, { adventure, may, hurt }: KindStep) {
  const { radius, damage, push } = FLEECE.zigzag;
  imp.vx = imp.vz = 0;
  for (const p of adventure.players.values()) if (Math.hypot(p.x - imp.x, p.z - imp.z) < radius && may(p)) hurt(p, damage, push);
}

function think(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, set, go, slow, turn, to, far, sees } = step, { now } = adventure, { memory } = imp, { zigzag, snap, bare } = FLEECE;
  const spots = [{ x: memory.x1 ?? 0, z: memory.z1 ?? 0 }, { x: memory.x2 ?? 0, z: memory.z2 ?? 0 }] as const;
  switch (imp.state) {
    case 'idle':
      // It found its coat on the way home.
      if (imp.form === BARE) { imp.form = COAT; takeCoat(adventure, imp); }
      return false;
    case 'chase': {
      if (imp.form === BARE) { set('flee'); return true; }
      if (!who) return false;
      const gap = far(who), angle = to(who);
      if (gap < snap.from && now >= (memory.snap ?? 0) && sees(who) && takeTurn(adventure, who, imp, snap.warns + snap.bites + 300)) { imp.dir = angle; set('snarl'); return true; }
      memory.ready ??= now + FLEECE.waits;
      if (gap > 2 && gap < 6 && now >= memory.ready && sees(who) && takeTurn(adventure, who, imp, zigzag.crouch + zigzag.spring * 2 + zigzag.between + 300)) {
        memory.side = adventure.random() < 0.5 ? -1 : 1; memory.told = 0;
        set('wind');
        return true;
      }
      if (gap > FLEECE.around + 1.6) { turn(angle, 9); go(FLEECER.speed * 1.25, imp.facing); return true; }
      // Around you, always the same way until something is there.
      memory.way ??= imp.id % 2 ? 1 : -1;
      const out = Math.max(-0.7, Math.min(0.7, (gap - FLEECE.around) * 0.6)), way = angle + memory.way * (Math.PI / 2 - out);
      const ahead = { x: imp.x + Math.sin(way) * 0.9, z: imp.z + Math.cos(way) * 0.9 };
      if ((!adventure.land.isFree(ahead.x, ahead.z) || stoneAt(adventure, ahead, 0.4)) && now > (memory.turned ?? 0)) { memory.way = -memory.way; memory.turned = now + 700; }
      turn(way, 10); go(FLEECE.trot, way);
      return true;
    }
    case 'wind': {
      slow(14);
      if (who && (t < zigzag.crouch - zigzag.lock || !memory.told)) {
        const a = to(who), side = memory.side!, dx = Math.sin(a), dz = Math.cos(a);
        memory.x1 = who.x + dz * side * zigzag.side; memory.z1 = who.z - dx * side * zigzag.side;
        memory.x2 = who.x - dz * side * zigzag.other + dx * zigzag.behind; memory.z2 = who.z + dx * side * zigzag.other + dz * zigzag.behind;
        memory.told = 1;
        tell(adventure, { t: 'spots', by: imp.id, at: [tidy(memory.x1), tidy(memory.z1), tidy(memory.x2), tidy(memory.z2)], radius: zigzag.radius, first: zigzag.crouch + zigzag.spring - t, second: zigzag.crouch + zigzag.spring * 2 + zigzag.between - t });
      }
      turn(to(spots[0]), 12);
      if (t >= zigzag.crouch) set('pounce');
      return true;
    }
    case 'pounce': case 'spring': {
      const first = imp.state === 'pounce';
      if (t >= zigzag.spring) { land(imp, step); set(first ? 'crouch' : 'tired'); if (!first) memory.ready = now + zigzag.pants + FLEECE.waits + adventure.random() * FLEECE.more; return true; }
      if (spring(imp, step, spots[first ? 0 : 1])) { imp.vx *= -0.35; imp.vz *= -0.35; peel(imp, step); }
      return true;
    }
    case 'crouch': imp.vx = imp.vz = 0; turn(to(spots[1]), 18); if (t >= zigzag.between) set('spring'); return true;
    case 'snarl':
      slow(12);
      if (who && t < snap.warns - 180) imp.dir += Math.max(-0.2, Math.min(0.2, wrap(to(who) - imp.dir)));
      imp.facing = imp.dir;
      if (t >= snap.warns) { imp.bitten = false; imp.vx = Math.sin(imp.dir) * 4; imp.vz = Math.cos(imp.dir) * 4; set('snap'); }
      return true;
    case 'snap':
      slow(9);
      if (!imp.bitten && t >= 50) for (const p of adventure.players.values()) if (far(p) < snap.reach && Math.abs(wrap(to(p) - imp.dir)) < snap.arc && step.may(p) && sees(p)) { imp.bitten = true; step.hurt(p, snap.damage, snap.push); }
      if (t >= snap.bites + 200) { memory.snap = now + snap.again; set('chase'); }
      return true;
    case 'tired': slow(9); if (t >= zigzag.pants) set('chase'); return true;
    case 'peel': {
      if (!coatOf(adventure, imp)) {
        // It lands where there is room for it.
        const { x, z } = imp, off = memory.off ?? imp.facing + Math.PI;
        const at = [0, 0.6, -0.6, 1.3, -1.3, 2, -2].map(a => ({ x: x + Math.sin(off + a) * bare.flies, z: z + Math.cos(off + a) * bare.flies })).find(p => adventure.land.isFree(p.x, p.z) && !stoneAt(adventure, p, 0.3)) ?? { x, z };
        dropCoat(adventure, imp, at); memory.sore = 0; memory.runs = now + bare.startled + bare.runs;
      }
      slow(7);
      if (t >= bare.startled) set('flee');
      return true;
    }
    case 'flee': {
      const coat = coatOf(adventure, imp);
      if (!coat) { imp.form = COAT; set('chase'); return true; }
      const gap = far(coat), back = now >= memory.runs!;
      if (gap < 0.45 && back) { set('dress'); return true; }
      if (back || !who || gap > 6) { turn(to(coat), 11); go(bare.speed, to(coat)); return true; }
      // Around its coat, on the side away from you.
      const danger = far(who), away = to(who) + Math.PI, home = to(coat);
      const way = danger < bare.keeps ? away + Math.max(-1.1, Math.min(1.1, wrap(home - away))) * Math.min(1, gap / 3) : away + (imp.id % 2 ? 1.4 : -1.4);
      const free = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5].map(a => way + a).find(a => { const p = { x: imp.x + Math.sin(a) * 0.9, z: imp.z + Math.cos(a) * 0.9 }; return adventure.land.isFree(p.x, p.z) && !stoneAt(adventure, p, 0.3); }) ?? way;
      turn(free, 9); go(danger < bare.keeps ? bare.speed : 1.6, free);
      return true;
    }
    case 'dress':
      slow(12);
      if (t >= bare.dress) { imp.form = COAT; takeCoat(adventure, imp); memory.ready = now + FLEECE.waits; set('chase'); }
      return true;
    default: return false;
  }
}
