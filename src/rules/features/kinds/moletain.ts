// The Moletain: a mole with a small mountain on its back. It digs with only the peak showing, comes up, and slaps the ground:
// a crack runs out, and stones come up along it and stay. Its hands hurt whoever is right in front. Its back is solid rock, so hit it from the front while it is up. Under the ground nothing hurts it, and it gets a little health back.
// Breaking a stone right next to it makes it flinch. Hurt badly enough, it also fences people in.
import { STEP_MS } from '../../config';
import { CRAGS, raise, stoneAt, takeTurn } from '../crag-stones';
import { moreOf } from './more';
import type { Loose } from './remade';
import type { Imp, ImpState } from '../imps';
import { isScary, SIGNS } from './dread';
import type { Kind, KindStep } from './kind';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const DIG = {
  /** It comes up between `near` and `far` from you, once it has dug for `least`. After `most` it comes up right beside you too, so that nobody has to chase it. */
  near: 2.2, far: 5.6, keeps: 3.6, least: 650, most: 1400,
  emerges: 380, raises: 520, lock: 170, slaps: 380, up: 1900, /** How fast it turns to you while it is tired, in radians a second. */ turns: 1.5, quick: 900, dives: 450,
  /** What it gets back each time it is under the ground again: a share of its full health, and a share of what it is missing. One of a higher tier gets back no more than any other. */
  heals: { full: 0.05, missing: 0.05 },
  /** Its hands come down on whoever is right in front of it. `after`: how long into the slap. */
  slam: { after: 60, reach: 2.4, arc: 0.85, damage: 68, push: 1.6 },
  /** How far to each side of its front it can be hurt, in radians. */
  front: 1.45,
  /** Stones in a row: the first is this far from it. They come `warns` after the slap. */
  row: { first: 1.9, apart: 1, count: 6, warns: 620, each: 65 },
  /** Below this share of its health. A half circle on its own side of someone, so the way out is away from it. */
  fence: { below: 0.65, radius: 1.95, count: 7, arc: 1.65, warns: 850, again: 11_000 },
  /** A stone that breaks this near makes it flinch for `dizzy`. */
  flinch: 2.7, dizzy: 2100,
} as const;

/** Its numbers. What only the new version has can be left out. */
export type Dig = Loose<typeof DIG> & {
  /** How fast it digs, and for how long it goes around a stone of its own before it charges anyway. */
  digs?: number; detours?: number;
  /** So far to each side of the line in front of it its hands and its stones hurt people. Left out: its hands hit a wedge, and the stones as far as CRAGS says. */
  lane?: number;
  /** What a stone that comes up takes. */
  stone?: number;
  /**
   * After each slap it charges at you under the ground: it shakes for `warns`, stops turning `lock` before the end of that, and goes `long` tiles, so fast that
   * people have to step aside. Whoever is within `wide` is hurt. When it runs into a stone or anything else solid it is stunned for `bumps`, and otherwise it rests under the ground for `up` before it comes up to slap.
   * angrier: how much harder it hits with each further charge in a row, and with the slap after them (0.3: by three tenths), see `moletain` in more.ts.
   */
  charge?: { warns: number; lock: number; speed: number; long: number; wide: number; damage: number; push: number; bumps: number; up: number; angrier?: number };
};

const TAU = Math.PI * 2, wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
/** Whether only its peak looks out of the ground. */
export const isUnder = (state: ImpState) => state === 'sprout' || state === 'idle' || state === 'chase' || state === 'crouch' || state === 'spring';

export const MOLETAIN: Kind = {
  one: 'Moletain', many: 'Moletains', some: 'A Moletain',
  hp: 200, radius: 0.85, target: 1.4, speed: 2.9, stroll: 0.5, sight: 7.5, lose: 14, roam: 10, sprout: 700,
  range: DIG.far, wind: DIG.raises, lock: DIG.lock, pounce: 0, leap: 0, tired: DIG.up, bite: 0, damage: 48,
  hurt: 300, dead: 900, temper: Infinity, madPush: 0, killPush: 1.5, together: 1, tufts: false,
  forest: null, mountain: { share: 1, group: [1], nearest: 0 },
  takes: ({ state, facing }, angle, { damage }) => (isUnder(state) || state === 'dive' || state === 'emerge' || Math.abs(wrap(angle + Math.PI - facing)) > DIG.front && state !== 'dizzy' ? 0 : damage),
  covered: ({ state }) => isUnder(state) || state === 'dive' || state === 'emerge',
  opens: true,
  // It is far too heavy to push.
  struck: imp => { imp.vx = imp.vz = 0; return true; },
  think: digger(DIG),
};

/** How much harder it hits after so many further charges in a row. */
const anger = ({ charge }: Dig, { memory }: Imp) => 1 + (charge?.angrier ?? 0) * (memory.charges ?? 0);
/** How far the stones stray from a straight line. */
const STRAYS = 0.14;
function slap(D: Dig, imp: Imp, { adventure, who, sees, full, blow, reach, haste, may, far, to }: KindStep) {
  const { memory } = imp, { row, fence } = D, { now } = adventure, damage = blow(D.stone ?? CRAGS.stone.damage) * anger(D, imp);
  if (who && imp.hp < full * fence.below && now >= (memory.fence ?? 0)) {
    const toward = Math.atan2(imp.x - who.x, imp.z - who.z);
    memory.fence = now + fence.again; memory.up = D.quick;
    raise(adventure, imp, Array.from({ length: fence.count }, (_, i) => { const a = toward + (i / (fence.count - 1) * 2 - 1) * fence.arc; return { x: who.x + Math.sin(a) * fence.radius, z: who.z + Math.cos(a) * fence.radius }; }), fence.warns / haste, 0, damage);
    return;
  }
  memory.up = D.up;
  const send = (dir: number, own = true) => {
    const places = Array.from({ length: row.count }, (_, i) => {
      // Not quite in a straight line.
      const d = row.first + i * row.apart * reach, side = (i % 2 ? 1 : -1) * STRAYS;
      return { x: imp.x + Math.sin(dir) * d + Math.cos(dir) * side, z: imp.z + Math.cos(dir) * d - Math.sin(dir) * side };
    }), end = places.findIndex(at => !sees(at));
    // It ends at the edge of a cliff or a wall.
    raise(adventure, imp, end < 0 ? places : places.slice(0, end), row.warns / haste, row.each, damage, D.lane && D.lane - STRAYS, own || !D.lane ? undefined : { way: dir, long: row.first + ((end < 0 ? row.count : end) - 1) * row.apart * reach, wide: D.lane });
  };
  send(imp.dir);
  // An Elite sends a row at others as well, unless they stand in the first one.
  if (isScary(imp)) for (const p of [...adventure.players.values()].filter(p => p !== who && may(p) && far(p) < D.far + 1.5 && Math.abs(wrap(to(p) - imp.dir)) > 0.35).sort((a, b) => far(a) - far(b)).slice(0, SIGNS.moletain.at - 1)) send(to(p), false);
}

const isInFront = ({ lane, slam }: Dig, off: number, gap: number) => (lane ? Math.cos(off) > 0 && Math.abs(Math.sin(off)) * gap < lane : Math.abs(off) < slam.arc);

/** How one with these numbers behaves. */
export function digger(D: Dig) { return (imp: Imp, step: KindStep): boolean => {
  const { adventure, t, who, set, go, slow, turn, to, far, sees } = step, { memory } = imp, digs = D.digs ?? MOLETAIN.speed;
  // crags.ts says so when a stone broke next to it.
  if (memory.shaken) { memory.shaken = 0; if (imp.state !== 'dizzy') { imp.vx = imp.vz = 0; set('dizzy'); return true; } }
  switch (imp.state) {
    case 'chase': {
      if (!who) return false;
      const gap = far(who), a = to(who);
      turn(a, 6);
      if (D.charge && memory.next) {
        // It goes around you first when one of its own stones is right in front of it. After a while it doesn't care.
        const blocked = t < (D.detours ?? 2200) && [0.8, 1.6].some(d => stoneAt(adventure, { x: imp.x + Math.sin(a) * d, z: imp.z + Math.cos(a) * d }, 0.3));
        if (t > D.least && !blocked && gap < D.charge.long && sees(who) && takeTurn(adventure, who, imp, D.charge.warns + 900)) { imp.dir = a; memory.charges = 0; imp.bitten = false; set('crouch'); }
        else go(digs * (gap > D.keeps + 0.5 ? 1 : 0.4), gap > D.keeps + 0.5 ? a : a + (imp.id % 2 ? 1.5 : -1.5));
        return true;
      }
      if (t > (memory.rests || D.least) && (gap > D.near || t > D.most) && gap < D.far && sees(who) && !stoneAt(adventure, imp, 0.8) && takeTurn(adventure, who, imp, D.emerges + D.raises + D.row.warns + 700)) { memory.charges = 0; set('emerge'); if (imp.state !== 'chase') memory.rests = 0; return true; }
      // Resting there, it stays put, so that people can catch up with it.
      if (t < (memory.rests ?? 0) - D.least) { slow(14); return true; }
      // It keeps its distance, and digs around stones that are in its way.
      const way = gap > D.keeps + 0.5 ? a : gap < D.keeps - 0.8 ? a + Math.PI : a + (imp.id % 2 ? 1.5 : -1.5);
      go(digs * (Math.abs(gap - D.keeps) > 0.8 ? 1 : 0.5), way);
      return true;
    }
    case 'crouch': {
      const { warns, lock } = D.charge!;
      slow(14);
      if (who && t < warns - lock) imp.dir += wrap(to(who) - imp.dir) * 0.3;
      turn(imp.dir, 14);
      if (t >= warns) { imp.facing = imp.dir; memory.next = 0; memory.x = imp.x; memory.z = imp.z; memory.met = 0; set('spring'); }
      return true;
    }
    case 'spring': {
      const { speed, long, wide, damage, push, bumps, up } = D.charge!, gone = far({ x: memory.x!, z: memory.z! }), stone = stoneAt(adventure, imp, 0.35);
      // Something solid is in its way: a stone that it broke out itself, or a tree.
      if (stone || (t > 120 && gone - memory.met! < speed * 0.015)) { if (stone) stone.hp = 0; imp.vx = imp.vz = 0; memory.stunned = bumps; set('dizzy'); return true; }
      memory.met = gone;
      imp.facing = imp.dir; imp.vx = Math.sin(imp.dir) * speed * step.quick; imp.vz = Math.cos(imp.dir) * speed * step.quick;
      for (const p of adventure.players.values()) if (far(p) < wide * step.reach && step.may(p) && step.hurt(p, damage * anger(D, imp), push)) imp.bitten = true;
      // A higher one that missed turns around under the ground and comes again. When that missed as well, or a stone is in the way, it comes up right there and slaps.
      const again = moreOf('moletain', imp.rank);
      if ((gone >= long * step.reach || t > 1500) && who && !imp.bitten && again) {
        const a = to(who), clear = !Array.from({ length: Math.floor(far(who) / 0.6) }, (_, i) => (i + 1) * 0.6).some(d => stoneAt(adventure, { x: imp.x + Math.sin(a) * d, z: imp.z + Math.cos(a) * d }, 0.35));
        if (memory.charges! < again && clear) { memory.charges!++; imp.dir = a; set('crouch'); return true; }
        if (far(who) < D.far && sees(who)) { set('emerge'); return true; }
      }
      // It slaps next, and stays under the ground until then. Coming up for a breath first looked like a hiccup: up, down and up again.
      if (gone >= long * step.reach || t > 1500) { memory.rests = up + D.dives + D.least; set('chase'); }
      return true;
    }
    case 'emerge': slow(14); if (who) turn(to(who), 10); if (t >= D.emerges) { imp.dir = imp.facing; set('wind'); } return true;
    case 'wind':
      slow(14);
      if (who && t < D.raises - D.lock) turn(to(who), 9);
      if (t >= D.raises) { imp.dir = imp.facing; memory.slammed = 0; memory.next = 1; set('slap'); slap(D, imp, step); }
      return true;
    case 'slap':
      slow(14);
      if (!memory.slammed && t >= D.slam.after) { memory.slammed = 1; for (const p of adventure.players.values()) if (far(p) < D.slam.reach * step.reach && isInFront(D, wrap(to(p) - imp.dir), far(p)) && step.may(p) && sees(p)) step.hurt(p, D.slam.damage * anger(D, imp), D.slam.push); }
      if (t >= D.slaps) set('tired');
      return true;
    // It turns to you, but slowly.
    case 'tired': slow(14); if (who) imp.facing += Math.max(-D.turns * STEP_MS / 1000, Math.min(D.turns * STEP_MS / 1000, wrap(to(who) - imp.facing))); if (t >= (memory.up ?? D.up)) set('dive'); return true;
    case 'dizzy': slow(14); if (t >= (memory.stunned || D.dizzy)) { memory.stunned = 0; if (D.charge && !memory.next) memory.rests = D.charge.up + D.dives; set('dive'); }; return true;
    case 'dive': slow(14); if (t >= D.dives) { const hp = step.full, plain = Math.min(1, MOLETAIN.hp / hp); imp.hp = Math.min(hp, imp.hp + Math.round((hp * D.heals.full + (hp - imp.hp) * D.heals.missing) * plain)); set('chase'); } return true;
    default: return false;
  }
}; }
