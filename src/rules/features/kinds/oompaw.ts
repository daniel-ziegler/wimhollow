// The Oompaw: a marmot with an alphorn on a sled, from the mountain. It breathes in for a long time and blows one blast of sound and
// lightning, much too fast to run from, which comes off a wall once. When it comes straight back into its horn, the horn is
// plugged. When you stay close it shoots you back with a burst of air and breathes in for its blast at once, or it slides away.
import { moveBy } from '../crag-moves';
import { blow, CRAGS, mirrorsIn, numb, stoneAt, stonesComing, takeTurn } from '../crag-stones';
import { blastWay, besideLine, offMirrors, type Mirror, type Shot, type Way } from '../horn-blast';
import type { Adventure } from '../../adventure';
import { STEP_MS } from '../../config';
import type { Imp } from '../imps';
import { follow } from './aim';
import { closesIn, CLOSERS } from './closers';
import { touchPlayer } from '../combat';
import { isScary, SIGNS } from './dread';
import { isHeavy, type Kind, type KindStep } from './kind';
import { moreOf } from './more';
import type { Loose } from './remade';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const HORN = {
  /** How far the mouth of the horn is from its middle, and how near to that a blast has to come back. */
  long: 1.46, mouth: 0.55,
  /** `from`: how near you have to be. It turns with you while it breathes in, except at the end (`lock`). `kick`: how fast the blast pushes it back. */
  blast: { from: 9.5, warns: 790, lock: 240, ends: 750, kick: 5.5, rests: 1000, again: 1500, more: 900 },
  /** It breathes in, and a burst of air all around it shoots back everyone this near. It hurts nobody. It is fastest at first, and slows to nothing in `pushes`. Its blast follows at once. `again` is long enough that it slides away in between. */
  toot: { near: 2.8, breath: 900, blows: 380, reach: 3.7, pushes: 340, speed: 32, again: 4200 },
  slide: { near: 2.9, time: 850, speed: 7.2, again: 5200 },
  /** The horn swells up with its own blast inside, and then it lies on its back. */
  plug: { swells: 950, lies: 2600 },
} as const;

/** Its numbers. What only the new version has can be left out. */
export type Horn = Loose<typeof HORN> & {
  /** How far its blast goes, if not as far as in BLAST. */
  further?: number;
  /** How often its blast comes off something, if not once, and how much bigger and stronger each time makes it (0.1: by a tenth). */
  bounces?: number; grows?: number;
  /** How much further it goes in all each time (0.2: by a fifth). */
  longer?: number;
  /** What its blast takes when it comes straight, if not as in BLAST. */
  hits?: { damage: number };
  /** A blow into the horn, from the front, in the last so many milliseconds before the blast plugs it. */
  parry?: number;
  /** What its burst of air takes from whoever is still beside it. Without it, it only pushes. */
  gust?: number;
  /** It takes turns when you are close: a burst of air with its blast, and the next time it slides away. Without it, it slides only while its burst of air rests. */
  turns?: boolean;
  /**
   * It plays along with a Moletain: it blows its blast off a stone or off the Moletain itself, so that it hits you from another side. chance: how often, when it
   * could also blow straight at you, and only off something that is closer to you than it is itself. When something is in the way, it always tries. sooner: with such a shot it waits this much less for its next blast. waits: it holds its blast this long at most while stones are coming up.
   */
  trick?: { chance: number; sooner: number; waits: number; /** How fast it walks sideways while no stone stands right for that. */ sidles: number };
  /**
   * It keeps to an order, however many people hit it: a burst of air, then it slides away, then it blows, and not even a heavy blow breaks one of them off. backs: how fast it walks away from
   * people beside it while it has to wait, ready: how soon after it slid away it breathes in for its blast. Without it, whoever hits it often enough gets the next burst of air at once.
   */
  order?: { backs: number; ready: number };
  /** How fast it comes after you, if not as the Oompaw. Each blast throws it back a good way. */
  trots?: number;
};

const TAU = Math.PI * 2, wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
export const hornOf = (imp: { x: number; z: number; facing: number }) => ({ x: imp.x + Math.sin(imp.facing) * HORN.long, z: imp.z + Math.cos(imp.facing) * HORN.long });
/** In these its horn stands ready, so that a blast can go into it. */
export const hornOpen = ({ state }: Pick<Imp, 'state'>) => state !== 'plug' && state !== 'topple' && state !== 'dead' && state !== 'sprout' && state !== 'scoot';

export const OOMPAW: Kind = {
  one: 'Oompaw', many: 'Oompaws', some: 'An Oompaw',
  hp: 150, radius: 0.54, target: 0.72, speed: 1.1, stroll: 0.4, sight: 9, lose: 14, roam: 10, sprout: 600,
  range: HORN.blast.from, wind: HORN.blast.warns, lock: HORN.blast.lock, pounce: 0, leap: 0, tired: HORN.blast.rests, bite: 0, damage: 20,
  hurt: 330, dead: 800, temper: 3, madPush: 2, killPush: 5, strikesBack: 'brace', together: 1, tufts: false,
  forest: null, mountain: { share: 1, group: [1], nearest: 0 },
  // Only a heavy blow stops its tune, and nothing does while it can't move anyway.
  struck: (_imp, _angle, was, hit) => (was === 'plug' || was === 'topple' || was === 'scoot' || was === 'toot' || ((was === 'wind' || was === 'blow' || was === 'brace') && !isHeavy(hit)) ? true : null),
  think: blower(HORN),
};

/** The way that each one has shown and keeps to. */
const ways = new WeakMap<Imp, { way: Way; x: number; z: number; dir: number }>();
/** Shows everyone where the blast will go. It shows it again if the Oompaw was pushed. */
function aim(adventure: Adventure, imp: Imp, { further, bounces, longer }: Horn): Way {
  const old = ways.get(imp);
  if (old && old.dir === imp.dir && Math.hypot(old.x - imp.x, old.z - imp.z) < 0.1) return old.way;
  const { land } = adventure, dx = Math.sin(imp.dir), dz = Math.cos(imp.dir);
  // A horn that sticks in a wall blows from in front of it.
  let out: number = HORN.long;
  while (out > 0.3 && (land.stopsShot(imp.x + dx * out, imp.z + dz * out, 0.12) || stoneAt(adventure, { x: imp.x + dx * out, z: imp.z + dz * out }, 0.12))) out -= 0.1;
  const way = blastWay(land, mirrorsIn(adventure), { x: imp.x + dx * out, z: imp.z + dz * out }, imp.dir, further, bounces, longer);
  ways.set(imp, { way, x: imp.x, z: imp.z, dir: imp.dir });
  blow(adventure, imp, way, false);
  return way;
}

/** What each one's blast is to come off, one after the other. */
const targets = new WeakMap<Imp, readonly Mirror[]>();
/** How it has to face for that. With `any` it looks for the way whose last stone is closest to them. within: how close it has to be. */
function shotOff(adventure: Adventure, imp: Imp, who: { x: number; z: number }, { further, bounces = 1, longer }: Horn, ms: number, any: boolean, within = Infinity): Shot | null {
  const mirrors = mirrorsIn(adventure, ms), shot = (chain: readonly Mirror[]) => offMirrors(adventure.land, mirrors, chain, imp, HORN.long, who, further, bounces, longer);
  const old = any ? undefined : targets.get(imp)?.map(o => mirrors.find(m => Math.hypot(m.x - o.x, m.z - o.z) < 0.05)), kept = old?.every(m => m !== undefined) ? shot(old as Mirror[]) : null;
  if (kept) return kept;
  let best: Shot | null = null, least = within;
  const look = (chain: readonly Mirror[]) => { const found = shot(chain); if (found && found.last < least) { best = found; least = found.last; targets.set(imp, chain); } };
  // The closest first, and nothing that can't be closer than what it has, so that it looks at few of them.
  const near = mirrors.map(m => ({ m, d: Math.hypot(m.x - who.x, m.z - who.z) - (m.radius ?? CRAGS.stone.radius) - 0.2 })).sort((p, q) => p.d - q.d);
  for (const { m, d } of near) { if (d >= least) break; look([m]); if (bounces > 1) for (const n of mirrors) if (n !== m) look([n, m]); }
  return best;
}
/** Whether something stands between it and them, so that a straight blast wouldn't get there. */
function isBlocked(adventure: Adventure, imp: Imp, who: { x: number; z: number }, dir: number, further?: number) {
  const [a, b] = blastWay(adventure.land, mirrorsIn(adventure), { x: imp.x + Math.sin(dir) * HORN.long, z: imp.z + Math.cos(dir) * HORN.long }, dir, further, 0);
  return besideLine(who, a!, b!) > 0.5;
}

/** How one with these numbers behaves. */
export function blower(all: Horn) { return (imp: Imp, step: KindStep): boolean => {
  const bounces = moreOf('bounces', imp.rank), H = bounces ? { ...all, bounces: (all.bounces ?? 1) + bounces } : all;
  const { adventure, t, who, set, slow, turn, to, far, sees } = step, { now } = adventure, { memory } = imp, { blast, toot, slide, plug } = H;
  if (memory.plugged) { memory.plugged = 0; imp.mad = false; imp.row = 0; set('plug'); return true; }
  follow(imp, who);
  // Its blast follows at once, and no arrow stops that one.
  if (closesIn(imp, step, { damage: 0, push: 0, zaps: { met: (p, dir) => touchPlayer(adventure, p, dir, imp.id, () => numb(adventure, p, CLOSERS.zap.lasts, CLOSERS.zap.pace)) }, done: () => { memory.trick = 0; if (who) imp.dir = to(who); set('wind'); imp.mad = true; } })) return true;
  /** Slides away from you, or to whichever side has the most room. due: it is its turn to, however long ago the last one was. */
  const slip = (due = false) => {
    if (!who || (far(who) >= slide.near + 1 && !(due && H.order)) || (!due && now < (memory.slide ?? 0))) return false;
    const a = to(who), room = (way: number) => { let d = 0; for (; d < 5; d += 0.5) { const at = { x: imp.x + Math.sin(way) * (d + 0.5), z: imp.z + Math.cos(way) * (d + 0.5) }; if (!adventure.land.isFree(at.x, at.z) || stoneAt(adventure, at, 0.3)) break; } return d; };
    const best = [0, 0.5, -0.5, 1, -1, 1.5, -1.5].map(o => ({ way: a + Math.PI + o, d: room(a + Math.PI + o) - Math.abs(o) })).sort((p, q) => q.d - p.d)[0]!;
    if (best.d <= 1.5) return false;
    imp.dir = best.way; memory.slide = now + slide.again; memory.slips = 0; imp.mad = false; imp.row = 0; set('scoot');
    return true;
  };
  switch (imp.state) {
    case 'chase': {
      if (!who) return false;
      const gap = far(who), a = to(who);
      memory.ready ??= now + 700;
      turn(a, 5); slow(9);
      if (gap < slide.near && memory.slips && slip(true)) return true;
      if (gap < (isScary(imp) ? SIGNS.oompaw.from : toot.near) && now >= (memory.toot ?? 0) && !memory.shoots) { imp.dir = a; set('brace'); if (H.order && (imp.state as string) === 'brace') memory.toot = now + toot.breath + toot.blows + toot.again; return true; }
      if (gap < slide.near && !memory.shoots && slip()) return true;
      if ((gap > 2 || memory.shoots) && gap < blast.from && now >= memory.ready - (H.trick?.sooner ?? 0) && now >= (memory.looks ?? 0) && (H.trick || sees(who))) {
        // It makes up its mind once for each blast. When it can't blow straight at you, any way around will do.
        memory.wants ??= H.trick && adventure.random() < H.trick.chance ? 1 : 0;
        const seen = sees(who), blocked = H.trick !== undefined && (!seen || isBlocked(adventure, imp, who, a, H.further)), shot = memory.wants || blocked ? shotOff(adventure, imp, who, H, blast.warns, true, blocked ? undefined : gap) : null;
        // Looking takes a while with many stones, so it doesn't do it all the time.
        if (H.trick && !shot) memory.looks = now + 150;
        // Something is in its way, or stones are coming up, so it may soon have something better than a straight blast.
        memory.stuck = blocked && !shot ? 1 : 0;
        const holds = !shot && (blocked || (memory.wants && stonesComing(adventure))) && now < memory.ready + H.trick!.waits;
        if ((shot || (seen && now >= memory.ready && !holds)) && takeTurn(adventure, who, imp, blast.warns + blast.ends + 300)) {
          memory.trick = shot ? 1 : 0; delete memory.wants;
          imp.dir = shot ? shot.dir : a; set('wind'); return true;
        }
      }
      if (H.order && gap < slide.near) step.go(H.order.backs, a + Math.PI);
      else if (gap > blast.from - 1) step.go(H.trots ?? OOMPAW.speed, imp.facing);
      else if (H.trick && (memory.wants || memory.stuck) && gap > slide.near + 1 && mirrorsIn(adventure).length) step.go(H.trick.sidles, a + (imp.id % 2 ? 1.5 : -1.5));
      return true;
    }
    case 'wind': case 'brace': {
      // Whoever keeps hitting it sends it straight here, so it may be its turn to slide.
      if (imp.state === 'brace' && t < STEP_MS * 2 && memory.slips && slip(true)) return true;
      const breath = imp.state === 'brace', long = breath ? toot.breath : blast.warns, aims = t < long - (breath ? 150 : blast.lock);
      slow(12); memory.shoots = 0;
      // An Elite breathes in so hard that it pulls everybody closer. Whoever walks away gets away.
      if (breath && isScary(imp)) for (const p of adventure.players.values()) if (far(p) > 1.2 && far(p) < SIGNS.oompaw.far && step.may(p) && sees(p)) moveBy(adventure, p, to(p) + Math.PI, SIGNS.oompaw.pull * STEP_MS / 1000);
      const shot = !breath && memory.trick && who && aims ? shotOff(adventure, imp, who, H, long - t, false) ?? shotOff(adventure, imp, who, H, long - t, true) : null;
      // The ground shows it all the time, because the smallest turn sends it elsewhere. When it doesn't work any more, it aims straight at you.
      if (shot) { imp.dir = shot.dir; blow(adventure, imp, shot.way, false, undefined, true); }
      else if (who && aims) { if (!breath && memory.trick) { memory.trick = 0; blow(adventure, imp, [], false, undefined, true); } imp.dir += wrap(to(who) - imp.dir) * 0.35; }
      turn(imp.dir, 14);
      memory.open = !breath && H.parry && t >= long - H.parry ? 1 : 0;
      if (!breath && !aims) aim(adventure, imp, H);
      if (t >= long) {
        imp.facing = imp.dir; set(breath ? 'toot' : 'blow');
        if (breath && H.gust) for (const p of adventure.players.values()) if (far(p) < toot.reach * step.reach && step.may(p) && sees(p)) step.hurt(p, H.gust, 0);
        if (!breath) { blow(adventure, imp, aim(adventure, imp, H), true, (damage, bounces) => step.blow(H.hits ? H.hits.damage * (1 + (H.grows ?? 0)) ** bounces : damage), false, H.grows); imp.vx = -Math.sin(imp.dir) * blast.kick; imp.vz = -Math.cos(imp.dir) * blast.kick; }
      }
      return true;
    }
    case 'blow':
      slow(9); imp.facing = imp.dir;
      // A higher one breathes in again at once.
      if (t >= blast.ends && who && sees(who) && far(who) < blast.from && (memory.blasts ?? 0) < moreOf('blasts', imp.rank)) { memory.blasts = (memory.blasts ?? 0) + 1; ways.delete(imp); const shot = H.trick && adventure.random() < H.trick.chance ? shotOff(adventure, imp, who, H, blast.warns, true, far(who)) : null; memory.trick = shot ? 1 : 0; imp.dir = shot ? shot.dir : to(who); set('wind'); return true; }
      if (t >= blast.ends) { memory.blasts = 0; ways.delete(imp); memory.ready = now + blast.rests + blast.again + adventure.random() * blast.more; set('tired'); }
      return true;
    case 'toot':
      slow(12);
      if (t < toot.pushes) for (const p of adventure.players.values()) if (far(p) < toot.reach * step.reach + 2 * t / toot.pushes && step.may(p) && sees(p)) moveBy(adventure, p, to(p), toot.speed * (1 - t / toot.pushes) * STEP_MS / 1000);
      if (t >= toot.blows) {
        memory.toot = now + toot.again; if (H.turns) memory.slips = 1; imp.mad = false; imp.row = 0; if (H.order && slip(true)) return true; if (who) { memory.trick = 0; takeTurn(adventure, who, imp, blast.warns + blast.ends + 300); imp.dir = to(who); set('wind'); }
        // Without anybody, or while enough others attack them.
        if (imp.state === 'toot') set('chase');
      }
      return true;
    case 'scoot': {
      const speed = slide.speed * (1 - (t / slide.time) ** 3);
      if (H.order) turn(imp.dir, 12); else imp.facing = imp.dir;
      imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
      if (t >= slide.time) { if (H.order) memory.shoots = 1; memory.ready = H.order ? now + H.order.ready : Math.max(memory.ready ?? 0, now + 500); set('chase'); }
      return true;
    }
    case 'plug': slow(12); if (t >= plug.swells) set('topple'); return true;
    case 'topple': slow(12); if (t >= plug.lies) { memory.ready = now + 900; set('chase'); } return true;
    default: return false;
  }
}; }
