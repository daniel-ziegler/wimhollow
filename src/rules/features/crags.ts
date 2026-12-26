// The mountain's stones and notes at work: how they come up, roll, bounce, break and hurt. How the three enemies walk and when
// they attack is in kinds/fleecer.ts, oompaw.ts and moletain.ts.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import type { Player } from '../world';
import { addFoe, blast, canBeHurt, impsIn, hurtPlayer, removeFoe } from './combat';
import { CRAGS, cragsIn, roll, stoneAt, tell, tidy, type Note, type Stone } from './crag-stones';
import type { Feature } from './feature';
import { kindOf } from './kinds';
import { DIG, isUnder } from './kinds/moletain';
import { HORN, hornOf, hornOpen } from './kinds/oompaw';

const { stone: STONE, note: NOTE } = CRAGS, TAU = Math.PI * 2;
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
/** A note is moved in pieces this long, so that it can't jump over anything. */
const PIECE = 0.1;

/** What nobody can walk into: the stones that are up, and a Moletain out of the ground. */
export const bodiesOf = (stones: Iterable<{ x: number; z: number }>, foes: Iterable<{ readonly kind: string; readonly state: Parameters<typeof isUnder>[0]; x: number; z: number }>) =>
  [...[...stones].map(({ x, z }) => ({ x, z, radius: STONE.radius })), ...[...foes].filter(o => o.kind === 'moletain' && !isUnder(o.state) && o.state !== 'dead').map(({ x, z }) => ({ x, z, radius: 0.75 }))];

function rise(adventure: Adventure, stone: Stone) {
  stone.up = true;
  stone.foe = { x: stone.x, z: stone.z, radius: STONE.target, hit: (player, damage) => { stone.hp -= damage; stone.hitBy = player.id; if (stone.hp > 0) tell(adventure, { t: 'chip', id: stone.id, by: player.id }); else shake(adventure, stone); } };
  addFoe(adventure, stone.foe);
  for (const p of adventure.players.values()) if (far(p, stone) < STONE.hits && canBeHurt(adventure, p)) hurtPlayer(adventure, p, STONE.damage, far(p, stone) > 0.05 ? Math.atan2(p.x - stone.x, p.z - stone.z) : 0, STONE.push);
}
/** People broke it. A Moletain next to it flinches. */
function shake(adventure: Adventure, stone: Stone) { for (const o of impsIn(adventure).values()) if (o.kind === 'moletain' && o.state !== 'dead' && o.state !== 'sprout' && far(o, stone) < DIG.flinch) o.memory.shaken = 1; }

function drop(adventure: Adventure, note: Note, hit: boolean) {
  if (note.foe) removeFoe(adventure, note.foe);
  tell(adventure, { t: 'pop', id: note.id, x: tidy(note.x), z: tidy(note.z), hit });
}
/** Someone hits it back, towards an enemy if one is about there. */
function bat(adventure: Adventure, note: Note, player: Player, dir: number) {
  const { batted } = NOTE, aims = [...impsIn(adventure).values()].filter(o => o.state !== 'dead' && o.state !== 'sprout' && !(o.kind === 'moletain' && isUnder(o.state)))
    // Straight into the horn, if it is one with a horn.
    .map(o => (o.kind === 'oompaw' ? hornOf(o) : o)).map(o => ({ way: Math.atan2(o.x - note.x, o.z - note.z), gap: far(o, note) })).filter(o => o.gap < 11 && Math.abs(wrap(o.way - dir)) < batted.aims).sort((a, b) => a.gap - b.gap)[0];
  note.dir = aims?.way ?? dir; note.speed = batted.speed; note.batted = player; note.bounces = 0;
  roll(adventure, note, 'batted');
}
/** Turns it off a stone, a tree or a wall. Returns whether it did. */
function bounce(adventure: Adventure, note: Note): boolean {
  const ahead = PIECE + 0.02, { radius } = NOTE, at = { x: note.x + Math.sin(note.dir) * ahead, z: note.z + Math.cos(note.dir) * ahead }, stone = stoneAt(adventure, at, radius - 0.1);
  let x = 0, z = 0;
  if (stone) { x = note.x - stone.x; z = note.z - stone.z; } else {
    if (!adventure.land.stopsShot(at.x, at.z, radius - 0.1)) return false;
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; if (adventure.land.stopsShot(note.x + Math.sin(a) * ahead * 2, note.z + Math.cos(a) * ahead * 2, radius - 0.1)) { x -= Math.sin(a); z -= Math.cos(a); } }
  }
  const long = Math.hypot(x, z), dx = Math.sin(note.dir), dz = Math.cos(note.dir), into = long > 1e-6 ? (dx * x + dz * z) / long : -1;
  // It is on its way out already.
  if (into >= 0) return false;
  note.dir = long > 1e-6 ? Math.atan2(dx - 2 * into * x / long, dz - 2 * into * z / long) : note.dir + Math.PI;
  note.bounces++;
  return true;
}
/** Moves one, and returns whether it is still there. */
function fly(adventure: Adventure, note: Note): boolean {
  const { now } = adventure, far_ = note.speed * STEP_MS / 1000, parts = Math.ceil(far_ / PIECE);
  for (let i = 0; i < parts; i++) {
    if (bounce(adventure, note)) { if (note.bounces > NOTE.bounces) { drop(adventure, note, false); return false; } roll(adventure, note, 'bounce'); }
    note.x += Math.sin(note.dir) * far_ / parts; note.z += Math.cos(note.dir) * far_ / parts;
    if (now - note.from > NOTE.leaves || note.batted) for (const o of impsIn(adventure).values()) if (o.kind === 'oompaw' && hornOpen(o) && far(hornOf(o), note) < HORN.mouth && Math.cos(note.dir - o.facing) < 0) {
      o.memory.plugged = 1;
      drop(adventure, note, true);
      return false;
    }
    if (note.batted) {
      const { target, damage, push } = NOTE.batted, hit = [...impsIn(adventure).values()].find(o => o.state !== 'dead' && o.state !== 'sprout' && far(o, note) < kindOf(o).target + target - 0.3);
      if (hit) { blast(adventure, note.batted, note, note.dir, hit, { damage, stagger: 0, push, near: 0, blast: -9 }); drop(adventure, note, true); return false; }
    } else {
      const hit = [...adventure.players.values()].find(p => far(p, note) < NOTE.hits && canBeHurt(adventure, p));
      if (hit) { hurtPlayer(adventure, hit, NOTE.damage, note.dir, NOTE.push); drop(adventure, note, true); return false; }
    }
  }
  return true;
}

export const crags: Feature = {
  joined(adventure, player) {
    const here = cragsIn(adventure), { now } = adventure;
    for (const s of here.stones) tell(adventure, { t: 'stone', id: s.id, x: s.x, z: s.z, in: s.rises - now, left: s.ends - now }, player);
    for (const n of here.notes) roll(adventure, n, 'bounce', player);
    for (const [by, { x, z }] of here.coats) tell(adventure, { t: 'coat', by, at: [tidy(x), tidy(z)] }, player);
  },
  step(adventure) {
    const here = cragsIn(adventure), { now } = adventure, { land } = adventure;
    if (here.coats.size) { const all = new Set(impsIn(adventure).values()); for (const [id, coat] of here.coats) if (!all.has(coat.by)) { here.coats.delete(id); tell(adventure, { t: 'coat', by: id, at: null }); } }
    here.notes = here.notes.filter(note => {
      if (!note.foe) addFoe(adventure, note.foe = { get x() { return note.x; }, get z() { return note.z; }, radius: NOTE.radius + 0.15, hit: (player, _damage, dir) => bat(adventure, note, player, dir) });
      if (now < note.ends) return fly(adventure, note);
      drop(adventure, note, false);
      return false;
    });
    here.stones = here.stones.filter(s => {
      if (!s.up && now >= s.rises) rise(adventure, s);
      if (s.hp > 0 && now < s.ends) return true;
      if (s.foe) removeFoe(adventure, s.foe);
      tell(adventure, { t: 'crumble', id: s.id, by: s.hp > 0 ? 0 : s.hitBy });
      return false;
    });
    const bodies = bodiesOf(here.stones.filter(s => s.up), impsIn(adventure).values());
    land.setBodies('crags', bodies);
    if (!bodies.length) return;
    for (const p of adventure.players.values()) { const at = { x: p.x, z: p.z }; if (land.keepOut(at)) adventure.moveTo(p, at.x, at.z); }
    // Enemies go around stones too, except one that digs under them or flies.
    for (const o of impsIn(adventure).values()) {
      if (o.kind === 'moletain' || o.state === 'pounce' || o.state === 'spring' || o.state === 'dead') continue;
      const stone = stoneAt(adventure, o, kindOf(o).radius);
      if (!stone) continue;
      const gap = far(o, stone) || 0.01, need = STONE.radius + kindOf(o).radius, x = stone.x + (o.x - stone.x) / gap * need, z = stone.z + (o.z - stone.z) / gap * need;
      if (land.isFree(x, z)) { o.x = x; o.z = z; }
    }
  },
};
