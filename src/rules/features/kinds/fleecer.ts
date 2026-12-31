// The Fleecer: a wolf in a sheep's coat, from the mountain. First it plays the sheep, and grazes its way over to you. Then it hunts:
// it runs circles around you, leaps at where you are heading, and leaps again if it missed, or runs along with you and bites three times.
// Its coat soaks up small hits. A heavy one, fire, a stone or wall in its way, or half of its health gone takes the coat off.
// Then it howls, and the wolf is out: faster, and with one more leap in a row, but every hit hurts it fully.
import { coatOf, dropCoat, stoneAt, takeCoat, takeTurn } from '../crag-stones';
import type { Imp } from '../imps';
import { isScary, SIGNS } from './dread';
import { isHeavy, type Kind, type KindStep } from './kind';
import { moreOf } from './more';
import type { Player } from '../../world';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const FLEECE = {
  /** What a small hit still does through the coat, as a share, and how much of its health is left when it throws the coat off by itself. */
  soaks: 0.5, sheds: 0.5,
  /** The sheep: it comes this near like that, but not for longer than `most`. */
  sheep: { speed: 1.5, near: 2.7, most: 3200 },
  /** It runs around you this far away. `bare` numbers are for when the wolf is out. */
  around: 3.5, runs: 5.2, bareRuns: 6.3, waits: 650, more: 750, bareWaits: 350,
  leap: {
    /** The first crouch, and the short one before each further leap. For the last `lock` of them it doesn't turn any more. */
    crouch: 620, lock: 190, again: 400,
    /** How fast it flies, how far at least and at most, and how much further than you it aims. */
    speed: 14.5, least: 3, most: 6.4, past: 1.1,
    /** How near it has to pass, and what it takes. */
    hits: 0.78, damage: 32, push: 1.6, leaps: 2, bareLeaps: 3, pants: 1000, barePants: 800,
  },
  /** Three bites, each with a short lunge. Before each it draws its head back for `warns`, and for the last `lock` of that it stands still and doesn't turn.
   * The ground shows what the bite can reach from there: `shows` far, and `arc` to each side. The third is stronger. */
  bite: { from: 2.5, warns: [560, 380, 600], lock: [190, 170, 230], snaps: 210, runs: 5.4, lunges: 6, bites: 70, until: 130, reach: 1.3, shows: 1.9, arc: 0.8, damage: 11, hard: 22, push: 0.35, hardPush: 1.8, pants: 750, again: 2300 },
  /** It throws its coat off and howls. */
  howl: 900, howls: { after: 330, reach: 2.6, push: 1.6 }, flies: 1.7,
  /** It ran its head into something. */
  dizzy: 1700, bareDizzy: 1100,
};
/** What the Woolgather, its new version, has of its own on top. */
export type Hunt = typeof FLEECE & {
  /** How much further the last bite reaches, and how long it stands there after it. */
  last?: number; stuck?: number;
  /** It runs around you at this speed, in wide, even bends, and seldom turns back. Only what it winds up for is fast. */
  calm?: { circles: number; bare: number; turns: number; more: number };
  /** It walks between you and its friends, as long as it has its wool. */
  guards?: boolean;
};
/** What `form` says. */
export const COAT = 1, BARE = 0;

const TAU = Math.PI * 2, wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
/** What nothing stops once it has begun. */
const BUSY = new Set<Imp['state']>(['peel', 'wind', 'pounce', 'crouch', 'spring', 'snarl', 'snap']);

/** One that hunts by these numbers, which may change while it does. */
export const hunter = (F: Hunt): Kind => ({
  one: 'Fleecer', many: 'Fleecers', some: 'A Fleecer',
  hp: 170, radius: 0.45, target: 0.75, speed: 5.6, stroll: 0.8, sight: 7.5, lose: 14, roam: 12, sprout: 600,
  // Its attacks are its own, so `leap` and `bite` are 0.
  range: F.around, wind: F.leap.crouch, lock: F.leap.lock, pounce: 440, leap: 0, tired: F.leap.pants, bite: 0, damage: F.leap.damage,
  hurt: 260, dead: 800, temper: Infinity, madPush: 0, killPush: 6, together: 1, tufts: false,
  forest: null, mountain: { share: 1, group: [1], nearest: 0 }, form: COAT,
  takes: ({ form }, _angle, hit) => (form === COAT && !isHeavy(hit) ? Math.ceil(hit.damage * F.soaks) : hit.damage),
  struck: (imp, angle, was, hit, _gear, full) => {
    const { memory } = imp;
    if (imp.form === COAT) {
      if (!isHeavy(hit) && imp.hp > full * F.sheds) { if (was === 'lurk') memory.sheep = 0; return true; }
      imp.form = BARE; memory.off = angle;
      return 'peel';
    }
    // Only every other hit stops it, and none while it attacks.
    memory.sore = (memory.sore ?? 0) + 1;
    return BUSY.has(was) || memory.sore % 2 === 0 ? true : null;
  },
  think: (imp, step) => think(F, imp, step),
});
export const FLEECER = hunter(FLEECE);
/** How long it crouches before the leap that comes next. */
export const crouchOf = (state: Imp['state'], F: Hunt = FLEECE) => (state === 'crouch' ? F.leap.again : F.leap.crouch);

/** Where somebody will be when it gets there, if they go on like this. */
function ahead(F: Hunt, imp: Imp, who: Player, wait: number) {
  const { memory } = imp, vx = memory.vx ?? 0, vz = memory.vz ?? 0;
  let x = who.x, z = who.z;
  for (let i = 0; i < 2; i++) { const s = wait / 1000 + Math.hypot(x - imp.x, z - imp.z) / F.leap.speed; x = who.x + vx * s; z = who.z + vz * s; }
  return { x, z };
}
export function watch(imp: Imp, who: Player) {
  const { memory } = imp;
  if (memory.of === who.id) {
    // Steps are 50 ms apart. More than a dash can do is somebody who was moved.
    const vx = (who.x - memory.px!) * 20, vz = (who.z - memory.pz!) * 20, k = Math.hypot(vx, vz) > 14 ? 0 : 0.35;
    memory.vx = (memory.vx ?? 0) * (1 - k) + vx * k; memory.vz = (memory.vz ?? 0) * (1 - k) + vz * k;
  } else { memory.of = who.id; memory.vx = memory.vz = 0; }
  memory.px = who.x; memory.pz = who.z;
}

function think(F: Hunt, imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, set, go, slow, turn, to, far, sees } = step, { now } = adventure, { memory } = imp, { leap, bite, sheep } = F, bare = imp.form === BARE;
  const blocked = (angle: number, by: number) => { const p = { x: imp.x + Math.sin(angle) * by, z: imp.z + Math.cos(angle) * by }; return !adventure.land.isFree(p.x, p.z, 0.1) || !!stoneAt(adventure, p, 0.1); };
  if (who) watch(imp, who);
  switch (imp.state) {
    case 'idle':
      // It found its coat on the way home, and is a sheep again.
      if (bare) { imp.form = COAT; takeCoat(adventure, imp); }
      memory.sheep = 1; memory.ready = 0;
      return false;
    case 'chase': {
      if (!who) return false;
      const gap = far(who), angle = to(who);
      if (memory.sheep) { set('lurk'); return true; }
      if (gap < bite.from && now >= (memory.bite ?? 0) && sees(who) && takeTurn(adventure, who, imp, 2700)) { imp.dir = angle; memory.bites = 0; set('snarl'); return true; }
      memory.ready ||= now + 300;
      if (gap > 1.6 && gap < leap.most && now >= memory.ready && sees(who) && takeTurn(adventure, who, imp, 2600)) { memory.leaps = 0; memory.round = now; imp.dir = angle; set('wind'); return true; }
      const speed = bare ? F.bareRuns : F.runs;
      if (gap > F.around + 1.4) { turn(angle, 11); go(speed, imp.facing); return true; }
      // Whoever goes for its friends has to get past it.
      const friend = F.guards && !bare ? [...step.others].filter(o => o.kind !== imp.kind && o.state !== 'dead' && o.target === who.id && far(o) < 8).sort((a, b) => far(a) - far(b))[0] : undefined;
      if (friend) {
        const a = Math.atan2(friend.x - who.x, friend.z - who.z), off = Math.min(2.4, Math.hypot(friend.x - who.x, friend.z - who.z) * 0.6), at = { x: who.x + Math.sin(a) * off, z: who.z + Math.cos(a) * off };
        turn(angle, 9); if (far(at) > 0.35) go(speed, to(at)); else slow(10);
        return true;
      }
      // Around you, and suddenly the other way.
      memory.way ??= imp.id % 2 ? 1 : -1; memory.turns ??= now + (F.calm?.turns ?? 900);
      const out = Math.max(-0.8, Math.min(0.8, (gap - F.around) * 0.7)), way = angle + memory.way * (Math.PI / 2 - out);
      if (now > memory.turns || (blocked(way, 0.9) && now > (memory.turned ?? 0))) { memory.way = -memory.way; memory.turned = now + 500; memory.turns = now + (F.calm?.turns ?? 800) + adventure.random() * (F.calm?.more ?? 1300); }
      if (F.calm) { turn(way, 5); go(bare ? F.calm.bare : F.calm.circles, imp.facing); return true; }
      turn(way, 12); go(speed, way);
      return true;
    }
    case 'lurk': {
      if (!who) { set('chase'); return true; }
      // Nobody here but us sheep.
      if (!memory.sheep || far(who) < sheep.near || t > sheep.most) { memory.sheep = 0; memory.ready = now; set('chase'); return true; }
      const way = to(who) + Math.sin(t / 700) * 0.5; turn(way, 4);
      if (t % 1500 < 900) go(sheep.speed, imp.facing); else slow(8);
      return true;
    }
    case 'wind': case 'crouch': {
      slow(imp.state === 'crouch' ? 9 : 14);
      const left = crouchOf(imp.state, F) - t;
      if (who && left > leap.lock) { const at = ahead(F, imp, who, left), a = to(at); imp.dir += Math.max(-0.42, Math.min(0.42, wrap(a - imp.dir))); memory.goes = Math.max(leap.least, Math.min(leap.most, far(at) + leap.past)); }
      imp.facing = imp.dir;
      if (left <= 0) {
        // It stops short of a wall behind you, but not of a stone.
        imp.bitten = false; memory.goes ??= leap.least; const need = who ? Math.min(memory.goes, far(who)) : 0;
        for (let d = need; d < memory.goes; d += 0.3) if (!adventure.land.isFree(imp.x + Math.sin(imp.dir) * (d + 0.7), imp.z + Math.cos(imp.dir) * (d + 0.7), 0.1)) { memory.goes = Math.max(1, d); break; }
        memory.leaps = (memory.leaps ?? 0) + 1; set(imp.state === 'wind' ? 'pounce' : 'spring');
      }
      return true;
    }
    case 'pounce': case 'spring': {
      const ends = memory.goes! / leap.speed * 1000;
      if (t < ends && blocked(imp.dir, 0.5)) {
        // Straight into it. That takes the coat off, or knocks it silly.
        imp.vx = -Math.sin(imp.dir) * 4; imp.vz = -Math.cos(imp.dir) * 4; memory.sore = 0; set('dizzy');
        if (!bare) memory.lose = 1;
        return true;
      }
      if (t >= ends) {
        imp.vx *= 0.35; imp.vz *= 0.35;
        // An Elite leaps at everybody else as well, one after the other.
        if (isScary(imp)) {
          if (who) memory[`at${who.id}`] = memory.round!;
          const next = [...adventure.players.values()].filter(p => p !== who && memory[`at${p.id}`] !== memory.round && step.may(p) && far(p) < SIGNS.fleecer.far && sees(p)).sort((a, b) => far(a) - far(b))[0];
          if (next) { imp.target = next.id; memory.leaps = 0; imp.dir = to(next); set('crouch'); return true; }
        }
        const more = !imp.bitten && memory.leaps! < (bare ? leap.bareLeaps : leap.leaps) + moreOf('fleecer', imp.rank) && who && far(who) < leap.most + 1.5 && sees(who);
        if (more) { imp.dir = to(who); set('crouch'); return true; }
        memory.rests = bare ? leap.barePants : leap.pants; set('tired');
        return true;
      }
      imp.vx = Math.sin(imp.dir) * leap.speed; imp.vz = Math.cos(imp.dir) * leap.speed; imp.facing = imp.dir;
      for (const p of adventure.players.values()) if (memory.leapt !== memory.leaps! * 100 + p.id && far(p) < leap.hits * step.reach && step.may(p) && sees(p)) { memory.leapt = memory.leaps! * 100 + p.id; imp.bitten = true; step.hurt(p, leap.damage, leap.push); }
      return true;
    }
    case 'snarl': {
      const n = memory.bites ?? 0, warns = bite.warns[n]!;
      if (who && t < warns - bite.lock[n]!) { imp.dir += Math.max(-0.35, Math.min(0.35, wrap(to(who) - imp.dir))); if (far(who) > 1.1) go(bite.runs, imp.dir); else slow(10); } else slow(16);
      imp.facing = imp.dir;
      if (t >= warns) { imp.bitten = false; set('snap'); }
      return true;
    }
    case 'snap': {
      const hard = memory.bites === 2;
      if (t < 130 && who && far(who) > 0.8) { imp.vx = Math.sin(imp.dir) * bite.lunges; imp.vz = Math.cos(imp.dir) * bite.lunges; } else slow(12);
      if (!imp.bitten && t >= bite.bites && t < bite.until) for (const p of adventure.players.values()) if (far(p) < bite.reach * step.reach * (hard ? F.last ?? 1 : 1) && Math.abs(wrap(to(p) - imp.dir)) < bite.arc && step.may(p) && sees(p)) { imp.bitten = true; step.hurt(p, hard ? bite.hard : bite.damage, hard ? bite.hardPush : bite.push); }
      if (t >= bite.snaps) {
        memory.bites = (memory.bites ?? 0) + 1;
        if (memory.bites < 3 && who && far(who) < 3.6) set('snarl');
        else { memory.bite = now + bite.pants + bite.again; memory.rests = (hard && F.stuck) || bite.pants; set('tired'); }
      }
      return true;
    }
    case 'tired':
      slow(5);
      if (t >= (memory.rests ?? leap.pants)) { memory.ready = now + (imp.form === BARE ? F.bareWaits : F.waits) + adventure.random() * F.more; set('chase'); }
      return true;
    case 'dizzy':
      slow(7);
      if (memory.lose && t > 250) { memory.lose = 0; imp.form = BARE; toss(F, imp, step, imp.dir + Math.PI); }
      if (t >= (memory.howled ? F.bareDizzy : F.dizzy)) { memory.ready = now + 200; if (!memory.howled) set('peel'); else set('chase'); }
      return true;
    case 'peel':
      slow(8);
      if (!coatOf(adventure, imp)) toss(F, imp, step, memory.off ?? imp.facing + Math.PI);
      if (who) turn(to(who), 8);
      if (!memory.howled && t >= F.howls.after) { memory.howled = 1; for (const p of adventure.players.values()) if (far(p) < F.howls.reach && step.may(p)) step.hurt(p, 0, F.howls.push); }
      if (t >= F.howl) { memory.howled = 1; memory.ready = now; memory.bite = 0; set('chase'); }
      return true;
    default: return false;
  }
}
/** The coat lands where there is room for it. */
function toss(F: Hunt, imp: Imp, { adventure }: KindStep, off: number) {
  const { x, z } = imp;
  dropCoat(adventure, imp, [0, 0.6, -0.6, 1.3, -1.3, 2, -2].map(a => ({ x: x + Math.sin(off + a) * F.flies, z: z + Math.cos(off + a) * F.flies })).find(p => adventure.land.isFree(p.x, p.z) && !stoneAt(adventure, p, 0.3)) ?? { x, z });
  imp.memory.sore = 0; imp.memory.sheep = 0;
}
