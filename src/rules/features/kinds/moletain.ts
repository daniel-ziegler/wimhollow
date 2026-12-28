// The Moletain: a mole with a small mountain on its back. It digs with only the peak showing, comes up, and slaps the ground:
// a crack runs out, and stones come up along it and stay. Its hands hurt whoever is right in front. Its back is solid rock, so hit it from the front while it is up. Under the ground nothing hurts it, and it gets a little health back.
// Breaking a stone right next to it makes it flinch. Hurt badly enough, it also fences people in.
import { CRAGS, raise, stoneAt, takeTurn } from '../crag-stones';
import type { Imp, ImpState } from '../imps';
import type { Kind, KindStep } from './kind';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const DIG = {
  /** It comes up between `near` and `far` from you, once it has dug for `least`. After `most` it comes up right beside you too, so that nobody has to chase it. */
  near: 2.2, far: 5.6, keeps: 3.6, least: 650, most: 1400,
  emerges: 380, raises: 520, lock: 170, slaps: 380, up: 1900, quick: 900, dives: 450,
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

const TAU = Math.PI * 2, wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
/** Whether only its peak looks out of the ground. */
export const isUnder = (state: ImpState) => state === 'sprout' || state === 'idle' || state === 'chase';

export const MOLETAIN: Kind = {
  one: 'Moletain', many: 'Moletains', some: 'A Moletain',
  hp: 200, radius: 0.85, target: 1, speed: 2.9, stroll: 0.5, sight: 7.5, lose: 14, roam: 10, sprout: 700,
  range: DIG.far, wind: DIG.raises, lock: DIG.lock, pounce: 0, leap: 0, tired: DIG.up, bite: 0, damage: 48,
  hurt: 300, dead: 900, temper: Infinity, madPush: 0, killPush: 1.5, together: 1, tufts: false,
  forest: null, mountain: { share: 1, group: [1], nearest: 0 },
  takes: ({ state, facing }, angle, { damage }) => (isUnder(state) || state === 'dive' || state === 'emerge' || Math.abs(wrap(angle + Math.PI - facing)) > DIG.front && state !== 'dizzy' ? 0 : damage),
  covered: ({ state }) => isUnder(state) || state === 'dive' || state === 'emerge',
  opens: true,
  // It is far too heavy to push.
  struck: imp => { imp.vx = imp.vz = 0; return true; },
  think,
};

function slap(imp: Imp, { adventure, who, sees, full, blow, reach, haste }: KindStep) {
  const { memory } = imp, { row, fence } = DIG, { now } = adventure;
  if (who && imp.hp < full * fence.below && now >= (memory.fence ?? 0)) {
    const toward = Math.atan2(imp.x - who.x, imp.z - who.z);
    memory.fence = now + fence.again; memory.up = DIG.quick;
    raise(adventure, imp, Array.from({ length: fence.count }, (_, i) => { const a = toward + (i / (fence.count - 1) * 2 - 1) * fence.arc; return { x: who.x + Math.sin(a) * fence.radius, z: who.z + Math.cos(a) * fence.radius }; }), fence.warns / haste, 0, blow(CRAGS.stone.damage));
    return;
  }
  memory.up = DIG.up;
  const places = Array.from({ length: row.count }, (_, i) => {
    // Not quite in a straight line.
    const d = row.first + i * row.apart * reach, side = (i % 2 ? 1 : -1) * 0.14;
    return { x: imp.x + Math.sin(imp.dir) * d + Math.cos(imp.dir) * side, z: imp.z + Math.cos(imp.dir) * d - Math.sin(imp.dir) * side };
  }), end = places.findIndex(at => !sees(at));
  // It ends at the edge of a cliff or a wall.
  raise(adventure, imp, end < 0 ? places : places.slice(0, end), row.warns / haste, row.each, blow(CRAGS.stone.damage));
}

function think(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, set, go, slow, turn, to, far, sees } = step, { memory } = imp;
  // crags.ts says so when a stone broke next to it.
  if (memory.shaken) { memory.shaken = 0; if (imp.state !== 'dizzy') { imp.vx = imp.vz = 0; set('dizzy'); return true; } }
  switch (imp.state) {
    case 'chase': {
      if (!who) return false;
      const gap = far(who), a = to(who);
      turn(a, 6);
      if (t > DIG.least && (gap > DIG.near || t > DIG.most) && gap < DIG.far && sees(who) && !stoneAt(adventure, imp, 0.8) && takeTurn(adventure, who, imp, DIG.emerges + DIG.raises + DIG.row.warns + 700)) { set('emerge'); return true; }
      // It keeps its distance, and digs around stones that are in its way.
      const way = gap > DIG.keeps + 0.5 ? a : gap < DIG.keeps - 0.8 ? a + Math.PI : a + (imp.id % 2 ? 1.5 : -1.5);
      go(MOLETAIN.speed * (Math.abs(gap - DIG.keeps) > 0.8 ? 1 : 0.5), way);
      return true;
    }
    case 'emerge': slow(14); if (who) turn(to(who), 10); if (t >= DIG.emerges) { imp.dir = imp.facing; set('wind'); } return true;
    case 'wind':
      slow(14);
      if (who && t < DIG.raises - DIG.lock) turn(to(who), 9);
      if (t >= DIG.raises) { imp.dir = imp.facing; memory.slammed = 0; set('slap'); slap(imp, step); }
      return true;
    case 'slap':
      slow(14);
      if (!memory.slammed && t >= DIG.slam.after) { memory.slammed = 1; for (const p of adventure.players.values()) if (far(p) < DIG.slam.reach * step.reach && Math.abs(wrap(to(p) - imp.dir)) < DIG.slam.arc && step.may(p) && sees(p)) step.hurt(p, DIG.slam.damage, DIG.slam.push); }
      if (t >= DIG.slaps) set('tired');
      return true;
    // It turns to you, but slowly.
    case 'tired': slow(14); if (who) imp.facing += Math.max(-0.075, Math.min(0.075, wrap(to(who) - imp.facing))); if (t >= (memory.up ?? DIG.up)) set('dive'); return true;
    case 'dizzy': slow(14); if (t >= DIG.dizzy) set('dive'); return true;
    case 'dive': slow(14); if (t >= DIG.dives) { const hp = step.full, plain = Math.min(1, MOLETAIN.hp / hp); imp.hp = Math.min(hp, imp.hp + Math.round((hp * DIG.heals.full + (hp - imp.hp) * DIG.heals.missing) * plain)); set('chase'); } return true;
    default: return false;
  }
}
