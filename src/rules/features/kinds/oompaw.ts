// The Oompaw: a marmot with an alphorn on a sled, from the mountain. It blows three slow balls of thunder at you, which
// bounce off stones. Knock one back into its horn and the horn is plugged. When you come close it blows you back, or slides away.
import { moveBy } from '../crag-moves';
import { blow, stoneAt, takeTurn } from '../crag-stones';
import type { Imp } from '../imps';
import { isHeavy, type Kind, type KindStep } from './kind';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const HORN = {
  /** How far the mouth of the horn is from its middle, and how near to that a note has to roll in. */
  long: 1.75, mouth: 0.75,
  notes: { from: 9.5, warns: 1250, lock: 420, at: [60, 480, 900], ends: 1300, rests: 1000, again: 1700, more: 900 },
  /** How far ahead the ground shows the way of the notes. */
  shows: 8.5, wide: 0.45,
  /** It breathes in, and blows back whoever is in front of it. It hurts nobody. */
  toot: { near: 2.6, breath: 480, blows: 420, reach: 3.6, arc: 0.6, pushes: 260, speed: 11, again: 3200 },
  slide: { near: 2.9, time: 850, speed: 7.2, again: 5200 },
  /** The horn swells up with a note inside, and then it lies on its back. */
  plug: { swells: 950, lies: 2600 },
} as const;

const TAU = Math.PI * 2, wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
export const hornOf = (imp: { x: number; z: number; facing: number }) => ({ x: imp.x + Math.sin(imp.facing) * HORN.long, z: imp.z + Math.cos(imp.facing) * HORN.long });
/** In these its horn stands ready, so that a note can roll into it. */
export const hornOpen = ({ state }: Pick<Imp, 'state'>) => state !== 'plug' && state !== 'topple' && state !== 'dead' && state !== 'sprout' && state !== 'scoot';

export const OOMPAW: Kind = {
  one: 'Oompaw', many: 'Oompaws', some: 'An Oompaw',
  hp: 75, radius: 0.6, target: 0.8, speed: 1.1, stroll: 0.4, sight: 9, lose: 14, roam: 10, sprout: 600,
  range: HORN.notes.from, wind: HORN.notes.warns, lock: HORN.notes.lock, pounce: 0, leap: 0, tired: HORN.notes.rests, bite: 0, damage: 20,
  hurt: 330, dead: 800, temper: 3, madPush: 2, killPush: 5, strikesBack: 'brace', together: 1, tufts: false,
  forest: null, mountain: { share: 1, group: [1], nearest: 0 },
  // Only a heavy blow stops its tune, and nothing does while it can't move anyway.
  struck: (_imp, _angle, was, hit) => (was === 'plug' || was === 'topple' || was === 'scoot' || was === 'toot' || ((was === 'wind' || was === 'blow' || was === 'brace') && !isHeavy(hit)) ? true : null),
  think,
};

function think(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, set, slow, turn, to, far, sees } = step, { now } = adventure, { memory } = imp, { notes, toot, slide, plug } = HORN;
  if (memory.plugged) { memory.plugged = 0; imp.mad = false; imp.row = 0; set('plug'); return true; }
  /** Slides away from you, or to whichever side has the most room. */
  const slip = () => {
    if (!who || far(who) >= slide.near + 1 || now < (memory.slide ?? 0)) return false;
    const a = to(who), room = (way: number) => { let d = 0; for (; d < 5; d += 0.5) { const at = { x: imp.x + Math.sin(way) * (d + 0.5), z: imp.z + Math.cos(way) * (d + 0.5) }; if (!adventure.land.isFree(at.x, at.z) || stoneAt(adventure, at, 0.3)) break; } return d; };
    const best = [0, 0.5, -0.5, 1, -1, 1.5, -1.5].map(o => ({ way: a + Math.PI + o, d: room(a + Math.PI + o) - Math.abs(o) })).sort((p, q) => q.d - p.d)[0]!;
    if (best.d <= 1.5) return false;
    imp.dir = best.way; memory.slide = now + slide.again; set('scoot');
    return true;
  };
  switch (imp.state) {
    case 'chase': {
      if (!who) return false;
      const gap = far(who), a = to(who);
      memory.ready ??= now + 700;
      turn(a, 5); slow(9);
      if (gap < slide.near && slip()) return true;
      if (gap < toot.near && now >= (memory.toot ?? 0)) { imp.dir = a; set('brace'); return true; }
      if (gap > 2 && gap < notes.from && now >= memory.ready && sees(who) && takeTurn(adventure, who, imp, notes.warns + notes.ends + 500)) { imp.dir = a; set('wind'); return true; }
      if (gap > notes.from - 1) step.go(OOMPAW.speed, imp.facing);
      return true;
    }
    case 'wind': case 'brace': {
      const breath = imp.state === 'brace', long = breath ? toot.breath : notes.warns;
      slow(12);
      if (who && t < long - (breath ? 150 : notes.lock)) imp.dir += wrap(to(who) - imp.dir) * 0.35;
      turn(imp.dir, 14);
      if (t >= long) { imp.facing = imp.dir; memory.blown = 0; set(breath ? 'toot' : 'blow'); }
      return true;
    }
    case 'blow':
      slow(12); imp.facing = imp.dir;
      if (memory.blown! < notes.at.length && t >= notes.at[memory.blown!]!) { memory.blown!++; blow(adventure, imp, hornOf(imp), imp.dir); }
      if (t >= notes.ends) { memory.ready = now + notes.rests + notes.again + adventure.random() * notes.more; set('tired'); }
      return true;
    case 'toot':
      slow(12);
      if (t < toot.pushes) for (const p of adventure.players.values()) if (far(p) < toot.reach && Math.abs(wrap(to(p) - imp.dir)) < toot.arc && step.may(p) && sees(p)) moveBy(adventure, p, to(p), toot.speed * 0.05);
      if (t >= toot.blows) { memory.toot = now + toot.again; imp.mad = false; imp.row = 0; if (!slip()) set('chase'); }
      return true;
    case 'scoot': {
      const speed = slide.speed * (1 - (t / slide.time) ** 3);
      imp.facing = imp.dir; imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
      if (t >= slide.time) { memory.ready = Math.max(memory.ready ?? 0, now + 500); set('chase'); }
      return true;
    }
    case 'plug': slow(12); if (t >= plug.swells) set('topple'); return true;
    case 'topple': slow(12); if (t >= plug.lies) { memory.ready = now + 900; set('chase'); } return true;
    default: return false;
  }
}
