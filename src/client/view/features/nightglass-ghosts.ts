// Ghosts of the Nightglass Shield, made of its light and not of glass. One flies out with the right click and waits where it comes to rest until its owner dashes to it. Others stay behind on the way of each slash for a moment, and one is pushed ahead by the bash.
// A smaller one hangs on every enemy that is marked, and breaks as the mark goes off. The rules are in rules/features/nightglass-shield.ts and sent.ts.
import * as THREE from 'three';
import { moveIn, WEAPONS } from '../../../rules/features/combat';
import { DASHES, GHOST, type NightglassNews } from '../../../rules/features/nightglass-shield';
import { cameBy, goneAt, isThere, whereIs } from '../../../rules/features/sent';
import { clamp, smooth } from '../../../rules/numbers';
import { fightOf, msOf, type Swing } from '../../fight';
import type { Game } from '../../game';
import { NIGHTGLASS } from '../../makings/nightglass';
import { hush, share } from '../../others';
import { sentOf } from '../../sent';
import { tuned } from '../../tune';
import { ghostEdge, ghostPane } from '../gear/nightglass-shield';
import { yours } from '../mountain/ground';
import { carriedOn, onShield } from '../people';
import { tintOf } from '../wind/looks';
import { airOf, type RibbonPoint } from '../wind/wind';

const LOOKS = tuned('nightglass_shield', 'Its ghosts', { size: 1.5, high: 0.55, glass: 0.62, edge: 0.95, every: 22, stays: 210, slashes: 0.6, mark: 0.62 },
  { size: ['Size of the thrown one', 0.6, 3], high: ['How high it flies', 0.2, 1.2], glass: ['How strong its glass is', 0, 1], edge: ['How strong its edge is', 0, 1], every: ['Time between two in a slash, ms', 8, 80], stays: ['How long they stay there, ms', 40, 600], slashes: ['How strong those are', 0, 1], mark: ['Size of a mark', 0.2, 1.5] });
/** Toward the camera, for what always shows its face. */
const EYE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0.733, 0, 'YXZ'));
/** How far the bash pushes one ahead, in tiles, and for how long. How far those of the last turn drift out as it lands. */
const PUSHED = { far: 1.5, ms: 240 }, DRIFTS = 0.7;
/** How long the way of a dash stays in the air, in milliseconds. */
const STREAK = 260;

/** A place that counts from the ground up, as everything in here does. The one of a joint counts from the sea, which is more on the mountain. */
const grounded = (place: THREE.Matrix4) => { const own = place.clone(); own.elements[13] = own.elements[13]! - yours.lift; return own; };

interface Ghost { on: THREE.Group; glass: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; edge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }
interface Echo { at: number; ms: number; matrix: THREE.Matrix4; by: number; strong: number; /** Which way it drifts, and how far. */ dir: number; far: number; grows: number }
interface Dash { by: number; until: number; places: { x: number; z: number; at: number }[] }
interface Mark { by: number; imp: number | null; at: number; /** When it went off or ended. */ outAt: number; popped: boolean; x: number; z: number; high: number }

export function ghosts(game: Game) {
  const group = new THREE.Group(), fight = fightOf(game), pool: { held: Ghost[]; flat: Ghost[] } = { held: [], flat: [] }, last = new Map<Swing, number>(), done = new WeakSet<Swing>(), marks = new Map<string, Mark>();
  let shapes: { pane: THREE.BufferGeometry; edge: THREE.BufferGeometry; heldPane: THREE.BufferGeometry; heldEdge: THREE.BufferGeometry } | null = null, echoes: Echo[] = [], dashes: Dash[] = [], used = { held: 0, flat: 0 };
  const made = () => shapes ??= { pane: ghostPane(), edge: ghostEdge(), heldPane: onShield(ghostPane(true)), heldEdge: onShield(ghostEdge(true)) };
  /** held: it has the size and place of the one on an arm. The other one is around its own middle, and 1 is a tile. */
  const next = (held: boolean, glass: number, edge: number): Ghost => {
    const kind = held ? 'held' : 'flat', own = pool[kind], i = used[kind]++;
    let one = own[i];
    if (!one) {
      const paint = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide }), { pane, edge: rim, heldPane, heldEdge } = made();
      one = own[i] = { on: new THREE.Group(), glass: new THREE.Mesh(held ? heldPane : pane, paint(NIGHTGLASS.GLASS)), edge: new THREE.Mesh(held ? heldEdge : rim, paint(NIGHTGLASS.EDGE)) };
      one.glass.renderOrder = 5; one.edge.renderOrder = 6; one.on.matrixAutoUpdate = false; one.on.add(one.glass, one.edge); group.add(one.on);
    }
    one.on.visible = true; one.glass.material.opacity = LOOKS.glass * glass * share(); one.edge.material.opacity = LOOKS.edge * edge * share();
    return one;
  };
  const turn = new THREE.Quaternion(), spot = new THREE.Vector3(), size = new THREE.Vector3(), key = (by: number, imp: number | null) => `${by}:${imp}`;
  /** Where the enemy is that has this mark: in front of its chest. */
  const follow = (m: Mark) => {
    const imp = m.imp === null ? null : fight.imps.get(m.imp), boss = m.imp === null ? fight.boss : null;
    if (imp) { m.x = imp.x; m.z = imp.z; m.high = 0.55; } else if (boss) { m.x = boss.x; m.z = boss.z; m.high = 1.2; }
  };
  return {
    group,
    welcome() { echoes = []; dashes = []; marks.clear(); last.clear(); },
    news(m: NightglassNews, now: number) {
      const out = sentOf(game);
      // Your own flies already, and your dash has begun.
      if (m.t === 'sends') { if (m.by !== game.you) { out.set(m.by, { item: 'nightglass_shield', from: { x: m.x, z: m.z }, dir: m.dir, far: m.far, off: now, own: GHOST }); fight.note({ t: 'sends', by: m.by, x: m.x, z: m.z, dir: m.dir, n: 0 }); } }
      else if (m.t === 'dashes') { const at = game.people.get(m.by)?.shown; if (m.by !== game.you) { out.delete(m.by); if (at) fight.note({ t: 'comes', by: m.by, x: at.x, z: at.z, dir: 0, n: 0 }); } }
      else if (m.t === 'fades') out.delete(m.by);
      else if (m.t === 'marks') marks.set(key(m.by, m.imp), { by: m.by, imp: m.imp, at: now, outAt: Infinity, popped: false, x: m.x, z: m.z, high: 0.55 });
      else if (m.t === 'pops' || m.t === 'clears') {
        const had = marks.get(key(m.by, m.imp)); if (!had) return;
        had.outAt = now; had.popped = m.t === 'pops';
        if (!had.popped) return;
        hush(m.by !== game.you); airOf(game).ring({ x: m.x, z: m.z, far: 1.1, from: 0.25, at: now, ends: now + 240, tint: tintOf('nightglass_shield', m.element ?? null), early: 2.2 }); hush(false);
        fight.note({ t: 'pops', by: m.by, x: m.x, z: m.z, dir: 0, n: 0 });
      }
    },
    frame(now: number) {
      used = { held: 0, flat: 0 };
      const { moves } = WEAPONS.nightglass_shield;
      for (const [who, swing] of fight.swings) {
        if (swing.weapon !== 'nightglass_shield' || fight.down.has(who) || !fight.busy(who, now)) continue;
        const ms = msOf(swing, now), { contact } = moveIn(swing.weapon, swing.move), at = game.people.get(who)?.shown, joint = carriedOn.get(who)?.joint;
        if (!at || !joint) continue;
        // The way of each slash, with one after another where the shield just was. The last turn has them all around.
        const spins = swing.move === moves.length - 1;
        if ((swing.move < 2 || spins) && ms > contact - (spins ? 170 : 50) && ms < contact + (spins ? 90 : 45) && now - (last.get(swing) ?? -1e9) >= LOOKS.every * (spins ? 1.5 : 1)) {
          last.set(swing, now); joint.updateWorldMatrix(true, false);
          const e = joint.matrixWorld.elements, dir = Math.atan2(e[12]! - at.x, e[14]! - at.z);
          echoes.push({ at: now, ms: LOOKS.stays * (spins ? 1.5 : 1), matrix: grounded(joint.matrixWorld), by: who, strong: LOOKS.slashes, dir, far: spins ? DRIFTS : 0.12, grows: 0 });
        }
        if (swing.move === 2 && !done.has(swing) && ms >= contact - 15) { done.add(swing); joint.updateWorldMatrix(true, false); echoes.push({ at: now, ms: PUSHED.ms, matrix: grounded(joint.matrixWorld), by: who, strong: 1, dir: swing.dir, far: PUSHED.far, grows: 0.35 }); }
        if (swing.move === DASHES && !done.has(swing)) { done.add(swing); dashes.push({ by: who, until: now + 420, places: [] }); }
      }
      for (const swing of last.keys()) if (![...fight.swings.values()].includes(swing)) last.delete(swing);
      echoes = echoes.filter(e => now - e.at < e.ms);
      for (const e of echoes) {
        const q = (now - e.at) / e.ms, goes = (1 - (1 - q) ** 2) * e.far, left = 1 - smooth(q); hush(e.by !== game.you);
        const { on } = next(true, left * e.strong, left * e.strong * 0.8);
        on.matrix.copy(e.matrix);
        if (e.grows) on.matrix.scale(size.setScalar(1 + e.grows * q));
        on.matrix.elements[12] = e.matrix.elements[12]! + Math.sin(e.dir) * goes; on.matrix.elements[14] = e.matrix.elements[14]! + Math.cos(e.dir) * goes;
        on.matrixWorldNeedsUpdate = true;
      }
      // The one that they threw. It lies flat with its point ahead as it flies, and stands up where it waits, a little weaker all the time.
      for (const [who, sent] of sentOf(game)) {
        if (sent.item !== 'nightglass_shield') continue;
        const { x, z } = whereIs(sent, now), on = cameBy(sent, now), flown = sent.far / sent.own.fast * 1000, waits = Math.max(0, now - sent.off - flown), up = smooth(clamp(waits / 160)), left = clamp((goneAt(sent) - now) / 350), opens = 0.6 + 0.4 * clamp((now - sent.off) / 90);
        hush(who !== game.you);
        const g = next(false, left * (1 - 0.35 * clamp(waits / sent.own.stays)), left);
        // Flat: its back up and its point ahead. Up: it looks back to whoever threw it.
        turn.setFromEuler(new THREE.Euler(-Math.PI / 2 * (1 - up) - 0.12 * up, sent.dir + Math.PI, 0, 'YXZ'));
        const early = Math.max(0, 0.7 - on); spot.set(x + Math.sin(sent.dir) * early, LOOKS.high + 0.12 * up + 0.04 * up * Math.sin(now / 190), z + Math.cos(sent.dir) * early);
        g.on.matrix.compose(spot, turn, size.setScalar(LOOKS.size * opens * fight.bigOf(who))); g.on.matrixWorldNeedsUpdate = true;
        // Its air: two thin lines off its shoulders, as long as it is fast.
        const strong = isThere(sent, now) ? 1 - clamp(waits / 130) : 1, long = Math.min(on, 2.4) * strong;
        if (long > 0.15) for (const side of [-1, 1]) {
          const points: RibbonPoint[] = [], parts = 12, off = 0.3 * LOOKS.size * fight.bigOf(who) * side;
          for (let i = 0; i <= parts; i++) { const s = i / parts, back = long * (1 - s); points.push({ p: new THREE.Vector3(x - Math.sin(sent.dir) * back + Math.cos(sent.dir) * off * (0.75 + 0.25 * s), LOOKS.high, z - Math.cos(sent.dir) * back - Math.sin(sent.dir) * off * (0.75 + 0.25 * s)), gone: s * long, age: 0.6 * (1 - s), wide: 0.13 * s ** 0.7 }); }
          airOf(game).ribbon(points, 0.8 * strong, 0.2 + side * 0.1, tintOf('nightglass_shield', null));
        }
      }
      dashes = dashes.filter(d => now < d.until + STREAK);
      for (const d of dashes) {
        const at = game.people.get(d.by)?.shown, busy = now < d.until; if (at && busy) d.places.push({ x: at.x, z: at.z, at: now });
        const seen = d.places.filter(p => now - p.at < STREAK); if (seen.length < 3) continue;
        hush(d.by !== game.you);
        let gone = 0; const points: RibbonPoint[] = seen.map((p, i) => { if (i) gone += Math.hypot(p.x - seen[i - 1]!.x, p.z - seen[i - 1]!.z); const old = (now - p.at) / STREAK; return { p: new THREE.Vector3(p.x, 0.5, p.z), gone, age: old, wide: 0.42 * (1 - old) * Math.min(1, i / 3) }; });
        if (gone > 0.4) airOf(game).ribbon(points, 1, 0.4, tintOf('nightglass_shield', null));
      }
      for (const [id, m] of [...marks]) {
        const out = clamp((now - m.outAt) / (m.popped ? 190 : 260)); if (out >= 1) { marks.delete(id); continue; }
        if (m.outAt === Infinity) follow(m);
        hush(m.by !== game.you);
        const comes = 1 - (1 - clamp((now - m.at) / 160)) ** 3, scale = LOOKS.mark * (1.7 - 0.7 * comes) * (m.popped ? 1 + 0.9 * out : 1) * (m.high > 1 ? 1.7 : 1), strong = comes * (1 - out);
        const { on } = next(false, strong * 0.75, strong);
        on.matrix.compose(spot.set(m.x, m.high, m.z).add(TOWARD), EYE, size.setScalar(scale)); on.matrixWorldNeedsUpdate = true;
      }
      hush(false);
      for (const kind of ['held', 'flat'] as const) for (let i = used[kind]; i < pool[kind].length; i++) pool[kind][i]!.on.visible = false;
    },
  };
}
/** A mark hangs so far in front of the middle of an enemy, toward the camera. */
const TOWARD = new THREE.Vector3(Math.sin(0.733), 0, Math.cos(0.733)).multiplyScalar(0.5);
