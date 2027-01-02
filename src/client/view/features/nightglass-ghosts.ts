// Ghosts of the Nightglass Shield, made of its light and not of glass. One flies out with the right click and waits where it comes to rest until its owner dashes to it. Others stay behind on the way of each slash for a moment, and one is pushed ahead by the bash.
// A smaller one hangs on every enemy that is marked, and breaks as the mark goes off. The rules are in rules/features/nightglass-shield.ts and sent.ts.
import * as THREE from 'three';
import { moveIn, WEAPONS } from '../../../rules/features/combat';
import { DASHES, GHOST, MARK, type NightglassNews } from '../../../rules/features/nightglass-shield';
import { cameBy, goneAt, isThere, whereIs, type Sent } from '../../../rules/features/sent';
import { clamp, smooth } from '../../../rules/numbers';
import { fightOf, msOf, type Swing } from '../../fight';
import type { Game } from '../../game';
import { NIGHTGLASS, NIGHT_HIT } from '../../makings/nightglass';
import { fourOf } from '../../makings/mix';
import { elementsOf } from '../../elements';
import type { Element } from '../../../rules/features/build';
import { hush, share } from '../../others';
import { sentOf } from '../../sent';
import { tuned } from '../../tune';
import { ghostEdge, ghostPane } from '../gear/nightglass-shield';
import { yours } from '../mountain/ground';
import { carriedOn, onShield } from '../people';
import { tintOf } from '../wind/looks';
import { airOf, type RibbonPoint } from '../wind/wind';
import { DarkTrips } from './dark-trips';
import { ThrowTrails } from './nightglass-throw';

const LOOKS = tuned('nightglass_shield', 'Its ghosts', { size: 1.5, high: 0.55, glass: 0.62, edge: 0.95, every: 22, stays: 210, slashes: 0.6, mark: 0.62 },
  { size: ['Size of the thrown one', 0.6, 3], high: ['How high it flies', 0.2, 1.2], glass: ['How strong its glass is', 0, 1], edge: ['How strong its edge is', 0, 1], every: ['Time between two in a slash, ms', 8, 80], stays: ['How long they stay there, ms', 40, 600], slashes: ['How strong those are', 0, 1], mark: ['Size of a mark', 0.2, 1.5] });
/** Frost isn't an element of gear. */
const own = (e: string | null | undefined): Element | null => (e && e !== 'frost' ? e as Element : null);
/** Toward the camera, for what always shows its face. */
const EYE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0.733, 0, 'YXZ'));
/** How far the bash pushes one ahead, in tiles, and for how long. How far those of the last turn drift out as it lands. */
const PUSHED = { far: 1.85, ms: 240 }, DRIFTS = 1;
/** Those of a swing are larger than the shield and go further out, as far as it hits. */
const SWEEPS = { size: 1.35, out: 0.3 };
/** The huge bash at the end. While they turn and draw back, ghosts of the shield close in on it, one every so many milliseconds, and it glows more and more. Then a giant one goes ahead. from: how much larger they begin, and takes: how long each is on its way. */
const CHARGES = { every: 62, takes: 150, from: 1.1, glow: 0.9 }, STREAKS = { every: 24, takes: 190, from: 1.15, wide: 0.1 }, CRASHES = { far: 2.5, ms: 330, grows: 1.15 };
/** How they go to it: into the dark and out of it again, as with the daggers, only broader. */
const TRIP = tuned('nightglass_shield', 'The dash', { goes: 35, comes: 150, back: 60, wide: 1.7, fade: 300, smoke: 14 }, { goes: ['Time to vanish, ms', 10, 200], comes: ['Comes out after, ms', 50, 400], back: ['Time to come out, ms', 10, 300], wide: ['Width of the streak', 0, 4], fade: ['The streak fades in, ms', 30, 1000], smoke: ['Puffs of dark', 0, 40] });
/** The cut through somebody on the way of a dash: how long it is, in tiles, and how long it stays. */
const GASH = { long: 2.6, ms: 170 };
/** What the ghost leaves behind as it flies: the dark, so many tiles long, fainter ghosts, one every so many tiles, and for how long all of it stays. */
const WAKE = { long: 5.5, every: 1.1, stays: 190, wide: 1.5 };

/** If nobody dashes to it, it flies back to its owner, in so many milliseconds. */
const HOME = 280;
/** It is larger as it comes to rest, and settles in so many milliseconds. Around it is light of its own shape, which beats. */
const LANDS = { grows: 0.55, ms: 260 }, GLOW = { size: 1.22, strong: 0.55 };

/** A place that counts from the ground up, as everything in here does. The one of a joint counts from the sea, which is more on the mountain. */
const grounded = (place: THREE.Matrix4) => { const own = place.clone(); own.elements[13] = own.elements[13]! - yours.lift; return own; };

interface Ghost { on: THREE.Group; glass: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; edge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }
interface Echo { at: number; ms: number; matrix: THREE.Matrix4; by: number; strong: number; /** Which way it drifts, and how far. */ dir: number; far: number; grows: number }
interface Gash { by: number; at: number; x: number; z: number; dir: number }
interface Wake { streak: THREE.Group; from: { x: number; z: number }; last: number; came: boolean; over: number; x: number; z: number; dir: number; on: number; /** Whose it is, and how large. */ by: number; big: number; /** It isn't out any more. */ left?: true }
interface Home { by: number; at: number; x: number; z: number; big: number }
interface Mark { by: number; imp: number | null; at: number; /** When it went off or ended. */ outAt: number; popped: boolean; x: number; z: number; high: number }

export function ghosts(game: Game) {
  const group = new THREE.Group(), fight = fightOf(game), pool: { held: Ghost[]; flat: Ghost[] } = { held: [], flat: [] }, last = new Map<Swing, number>(), done = new WeakSet<Swing>(), marks = new Map<string, Mark>();
  let shapes: { pane: THREE.BufferGeometry; edge: THREE.BufferGeometry; heldPane: THREE.BufferGeometry; heldEdge: THREE.BufferGeometry } | null = null, homes: Home[] = [], echoes: Echo[] = [], gashes: Gash[] = [], faint: { at: number; x: number; z: number; dir: number; by: number; size: number }[] = [], before = 0, used = { held: 0, flat: 0 };
  const made = () => shapes ??= { pane: ghostPane(), edge: ghostEdge(), heldPane: onShield(ghostPane(true)), heldEdge: onShield(ghostEdge(true)) };
  /** held: it has the size and place of the one on an arm. The other one is around its own middle, and 1 is a tile. */
  const next = (held: boolean, glass: number, edge: number): Ghost => {
    const kind = held ? 'held' : 'flat', own = pool[kind], i = used[kind]++;
    let one = own[i];
    if (!one) {
      // The thrown one and the marks show through trees.
      const paint = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, depthTest: held, side: THREE.DoubleSide }), { pane, edge: rim, heldPane, heldEdge } = made();
      one = own[i] = { on: new THREE.Group(), glass: new THREE.Mesh(held ? heldPane : pane, paint(NIGHTGLASS.GLASS)), edge: new THREE.Mesh(held ? heldEdge : rim, paint(NIGHTGLASS.EDGE)) };
      one.glass.renderOrder = held ? 5 : 14; one.edge.renderOrder = held ? 6 : 15; one.on.matrixAutoUpdate = false; one.on.add(one.glass, one.edge); group.add(one.on);
    }
    one.on.visible = true; one.glass.material.opacity = LOOKS.glass * glass * share(); one.edge.material.opacity = LOOKS.edge * edge * share();
    return one;
  };
  const trips = new DarkTrips(game), wakes = new Map<Sent, Wake>(); group.add(trips.group);
  const trails = new ThrowTrails(); group.add(trails.group);
  const turn = new THREE.Quaternion(), spot = new THREE.Vector3(), size = new THREE.Vector3(), key = (by: number, imp: number | null) => `${by}:${imp}`;
  /** Where the enemy is that has this mark: in front of its chest. */
  const follow = (m: Mark) => {
    const imp = m.imp === null ? null : fight.imps.get(m.imp), boss = m.imp === null ? fight.boss : null;
    if (imp) { m.x = imp.x; m.z = imp.z; m.high = 0.55; } else if (boss) { m.x = boss.x; m.z = boss.z; m.high = 1.2; }
  };
  /** It breaks, and its glass flies on the way of the blow. */
  const pop = (m: Mark, now: number, dir: number, element: Element | null) => {
    follow(m); m.outAt = now; m.popped = true; hush(m.by !== game.you);
    const [, , pale, core] = element ? fourOf(element) : NIGHT_HIT;
    trips.shards(m, dir, [NIGHTGLASS.EDGE, NIGHTGLASS.GLASS, pale, core], m.high);
    hush(false); fight.note({ t: 'pops', by: m.by, x: m.x, z: m.z, dir: 0, n: 0 });
  };
  return {
    group,
    welcome() { trails.clear(); homes = []; echoes = []; gashes = []; marks.clear(); last.clear(); },
    news(m: NightglassNews, now: number) {
      const out = sentOf(game);
      // Your own flies already, and your dash has begun.
      if (m.t === 'sends') { if (m.by !== game.you) { out.set(m.by, { item: 'nightglass_shield', from: { x: m.x, z: m.z }, dir: m.dir, far: m.far, off: now, own: GHOST }); fight.note({ t: 'sends', by: m.by, x: m.x, z: m.z, dir: m.dir, n: 0 }); } }
      else if (m.t === 'dashes') { const at = game.people.get(m.by)?.shown; if (m.by !== game.you) { out.delete(m.by); if (at) fight.note({ t: 'comes', by: m.by, x: at.x, z: at.z, dir: 0, n: 0 }); } }
      else if (m.t === 'fades') out.delete(m.by);
      else if (m.t === 'marks') {
        // A boss has no hit of its own in `happened`.
        if (m.imp === null) { hush(m.by !== game.you); trails.star(m, now, 1.3, null, 1.1); hush(false); }
        marks.set(key(m.by, m.imp), { by: m.by, imp: m.imp, at: now, outAt: Infinity, popped: false, x: m.x, z: m.z, high: 0.55 });
      } else if (m.t === 'pops' || m.t === 'clears') {
        const had = marks.get(key(m.by, m.imp)); if (!had || had.popped) return;
        if (m.t === 'pops') pop(had, now, Math.random() * 6, m.element ?? null); else had.outAt = now;
      }
    },
    frame(now: number) {
      used = { held: 0, flat: 0 }; trails.begin();
      const { moves } = WEAPONS.nightglass_shield;
      for (const [who, swing] of fight.swings) {
        if (swing.weapon !== 'nightglass_shield' || fight.down.has(who) || !fight.busy(who, now)) continue;
        const ms = msOf(swing, now), { contact } = moveIn(swing.weapon, swing.move), at = game.people.get(who)?.shown, joint = carriedOn.get(who)?.joint;
        if (!at || !joint) continue;
        // The way of each slash, with one after another where the shield just was. The turn has them all around, and they get stronger as it charges.
        const spins = swing.move === moves.length - 2, crashes = swing.move === moves.length - 1;
        if ((swing.move < 2 || spins) && ms > contact - (spins ? 170 : 50) && ms < contact + (spins ? 150 : 45) && now - (last.get(swing) ?? -1e9) >= LOOKS.every * (spins ? 1.5 : 1)) {
          last.set(swing, now); joint.updateWorldMatrix(true, false);
          const e = joint.matrixWorld.elements, dir = Math.atan2(e[12]! - at.x, e[14]! - at.z);
          echoes.push({ at: now, ms: LOOKS.stays * (spins ? 1.5 : 1), matrix: grounded(joint.matrixWorld).scale(size.setScalar(SWEEPS.size)), by: who, strong: spins ? LOOKS.slashes * (0.6 + 0.9 * clamp((ms - contact + 170) / 320)) : LOOKS.slashes, dir, far: spins ? DRIFTS : SWEEPS.out, grows: 0 });
        }
        // It charges from the beginning of the turn until the huge bash sets off.
        const turned = WEAPONS.nightglass_shield.moves[moves.length - 2]!.time, sets = moves[moves.length - 1]!.contact - 20, charged = spins ? ms / (turned + sets) : crashes && ms < sets ? (turned + ms) / (turned + sets) : 0;
        if (charged > 0) {
          const since = charged * (turned + sets), strong = smooth(clamp(charged * 1.1)); joint.updateWorldMatrix(true, false); const held = grounded(joint.matrixWorld);
          hush(who !== game.you);
          for (let n = Math.floor(since / CHARGES.every); n >= 0 && since - n * CHARGES.every < CHARGES.takes; n--) {
            const q = (since - n * CHARGES.every) / CHARGES.takes, { on } = next(true, 0.25 * strong * q, strong * Math.sin(Math.PI * Math.min(1, q * 0.8 + 0.1)));
            on.matrix.copy(held).scale(size.setScalar(1 + CHARGES.from * (1 - q) ** 1.5)); on.matrixWorldNeedsUpdate = true;
          }
          // Streaks of light run into it from all around, more and more of them.
          const e = held.elements, mx = e[12]!, my = Math.max(0.35, e[13]!), mz = e[14]!;
          for (let n = Math.floor(since / STREAKS.every); n >= 0 && since - n * STREAKS.every < STREAKS.takes; n--) {
            const q = (since - n * STREAKS.every) / STREAKS.takes, begins = n * STREAKS.every / (turned + sets), a = n * 2.4 + swing.at % 7, up = Math.sin(n * 1.7) * 0.6, far = STREAKS.from * (0.75 + 0.5 * begins), head = far * (1 - q) ** 1.4, tail = Math.min(far, head + 0.55 * (0.4 + q)), points: RibbonPoint[] = [];
            for (let i = 0; i <= 6; i++) { const r = tail + (head - tail) * i / 6, b = a + r * 0.55; points.push({ p: new THREE.Vector3(mx + Math.sin(b) * r, Math.max(0.08, my + up * r), mz + Math.cos(b) * r), gone: r, age: 0.1, wide: STREAKS.wide * (0.6 + 0.6 * begins) * (i / 6) ** 0.7 }); }
            airOf(game).ribbon(points, (0.45 + 0.55 * begins) * Math.min(1, q * 4), 0.2 + n * 0.13 % 0.6, tintOf('nightglass_shield', null));
          }
          const { on } = next(true, 0.35 * strong, CHARGES.glow * strong); on.matrix.copy(held).scale(size.setScalar(1.06 + 0.05 * strong * Math.sin(now / 24))); on.matrixWorldNeedsUpdate = true;
          hush(false);
        }
        if (crashes && !done.has(swing) && ms >= contact - 15) { done.add(swing); joint.updateWorldMatrix(true, false); const matrix = grounded(joint.matrixWorld); for (const [late, part] of [[0, 1], [45, 0.6]] as const) echoes.push({ at: now + late, ms: CRASHES.ms, matrix, by: who, strong: part, dir: swing.dir, far: CRASHES.far * (0.55 + 0.45 * part), grows: CRASHES.grows }); }
        if (swing.move === 2 && !done.has(swing) && ms >= contact - 15) { done.add(swing); joint.updateWorldMatrix(true, false); echoes.push({ at: now, ms: PUSHED.ms, matrix: grounded(joint.matrixWorld), by: who, strong: 1, dir: swing.dir, far: PUSHED.far, grows: 0.35 }); }
        if (swing.move === DASHES && !done.has(swing)) { done.add(swing); hush(who !== game.you); trips.begin(who, TRIP, Math.max(TRIP.comes, (swing.holds ?? 0) + contact / swing.quick)); hush(false); }
      }
      for (const h of fight.happened) {
        if (h.t !== 'hit' || h.weapon !== 'nightglass_shield') continue;
        // Your own hit breaks the mark at once, and the server's word for it comes later.
        const mark = h.by === game.you ? marks.get(key(h.by, h.imp)) : undefined; if (mark && mark.outAt === Infinity && now - mark.at > 60) { const imp = fight.imps.get(h.imp); if (imp) fight.expects(imp, MARK.damage); pop(mark, now, h.dir, own(elementsOf(game).nth(h.by, fight.swings.get(h.by)?.move ?? 0))); }
        if (h.far) { hush(h.by !== game.you); trails.star(h, now, 1.15, h.dir); trips.shards(h, h.dir, NIGHT_HIT, 0.6); hush(false); continue; }
        if (fight.swings.get(h.by)?.move !== DASHES) continue;
        hush(h.by !== game.you); gashes.push({ by: h.by, at: now, x: h.x, z: h.z, dir: h.dir }); trips.drags(h, h.dir, 7); trips.shards(h, h.dir, NIGHT_HIT, 0.6); hush(false);
      }
      for (const swing of last.keys()) if (![...fight.swings.values()].includes(swing)) last.delete(swing);
      echoes = echoes.filter(e => now - e.at < e.ms);
      for (const e of echoes) {
        if (now < e.at) continue; const q = (now - e.at) / e.ms, goes = (1 - (1 - q) ** 2) * e.far, left = 1 - smooth(q); hush(e.by !== game.you);
        const { on } = next(true, left * e.strong, left * e.strong * 0.8);
        on.matrix.copy(e.matrix);
        if (e.grows) on.matrix.scale(size.setScalar(1 + e.grows * q));
        on.matrix.elements[12] = e.matrix.elements[12]! + Math.sin(e.dir) * goes; on.matrix.elements[14] = e.matrix.elements[14]! + Math.cos(e.dir) * goes;
        on.matrixWorldNeedsUpdate = true;
      }
      // The one that they threw. It lies flat with its point ahead as it flies, and stands up where it waits.
      for (const [who, sent] of sentOf(game)) {
        if (sent.item !== 'nightglass_shield') continue;
        const { x, z } = whereIs(sent, now), on = cameBy(sent, now), flown = sent.far / sent.own.fast * 1000, waits = Math.max(0, now - sent.off - flown), up = smooth(clamp(waits / 160)), lands = waits > 0 ? 1 - smooth(clamp(waits / LANDS.ms)) : 0, opens = 0.6 + 0.4 * clamp((now - sent.off) / 90);
        hush(who !== game.you);
        const g = next(false, 1.35, 1);
        // Flat: its back up and its point ahead. Up: it shows its face to the camera, because from the side hardly anything of it is left.
        turn.setFromEuler(new THREE.Euler(-Math.PI / 2, sent.dir + Math.PI, 0, 'YXZ')).slerp(EYE, up);
        const early = Math.max(0, 0.7 - on); spot.set(x + Math.sin(sent.dir) * early, LOOKS.high + 0.3 * up + 0.04 * up * Math.sin(now / 190), z + Math.cos(sent.dir) * early);
        g.on.matrix.compose(spot, turn, size.setScalar(LOOKS.size * opens * (1 + LANDS.grows * lands) * fight.bigOf(who))); g.on.matrixWorldNeedsUpdate = true;
        // Light of its own shape around it, strongest as it comes to rest.
        const glow = next(false, 0, GLOW.strong * (0.75 + 0.25 * Math.sin(now / 130)) * (1 + lands)); glow.on.matrix.copy(g.on.matrix).scale(size.setScalar(GLOW.size + 0.25 * lands)); glow.on.matrixWorldNeedsUpdate = true;
        const owner = game.people.get(who)?.shown; if (owner && waits > 0) trails.thread(owner, { x, z }, LOOKS.high, now, clamp(waits / 200));
        // Its wake: a broad streak of the dark with a pale core, two thin lines off its shoulders, and fainter ghosts of itself.
        let wake = wakes.get(sent); if (!wake) { wakes.set(sent, wake = { streak: trips.streak(), from: sent.from, last: 0, came: false, over: 0, x, z, dir: sent.dir, on, by: who, big: fight.bigOf(who) }); trips.puff(sent.from, 9); trips.drags(sent.from, sent.dir, 8); }
        wake.x = x; wake.z = z; wake.on = on;
        const size1 = LOOKS.size * fight.bigOf(who);
        while (wake.last + WAKE.every < on) { wake.last += WAKE.every; if (sent.far - wake.last > 0.5) faint.push({ at: now - (on - wake.last) / sent.own.fast * 1000, x: sent.from.x + Math.sin(sent.dir) * wake.last, z: sent.from.z + Math.cos(sent.dir) * wake.last, dir: sent.dir, by: who, size: size1 }); }
        if (!wake.came && isThere(sent, now)) { wake.came = true; trips.puff({ x, z }, 9); trips.shards({ x, z }, sent.dir, NIGHT_HIT, 0.55); trails.star({ x, z }, now, 1); }
        const strong = isThere(sent, now) ? 1 - clamp(waits / 150) : 1, long = Math.min(on, 3.4) * strong;
        if (long > 0.15) for (const side of [-1, 1]) {
          const points: RibbonPoint[] = [], parts = 12, off = 0.3 * size1 * side;
          for (let i = 0; i <= parts; i++) { const s = i / parts, back = long * (1 - s); points.push({ p: new THREE.Vector3(x - Math.sin(sent.dir) * back + Math.cos(sent.dir) * off * (0.75 + 0.25 * s), LOOKS.high, z - Math.cos(sent.dir) * back - Math.sin(sent.dir) * off * (0.75 + 0.25 * s)), gone: s * long, age: 0.6 * (1 - s), wide: 0.17 * s ** 0.7 }); }
          airOf(game).ribbon(points, 0.9 * strong, 0.2 + side * 0.1, tintOf('nightglass_shield', null));
        }
      }
      for (const [sent, w] of wakes) {
        hush(w.by !== game.you);
        trails.way(sent.from, w, LOOKS.high - 0.04, on => now - sent.off - on / sent.own.fast * 1000, w.big);
        // Its time is over and nobody came, so it goes home.
        if (!w.left && sentOf(game).get(w.by) !== sent) { w.left = true; if (now >= goneAt(sent) - 100 && !fight.down.has(w.by)) homes.push({ by: w.by, at: now, x: w.x, z: w.z, big: w.big }); }
        // It stays for a moment after it has come to rest, or after somebody has followed it.
        if (w.came || ![...sentOf(game).values()].includes(sent)) w.over += Math.min(50, now - before) / WAKE.stays;
        if (w.over >= 1) { w.streak.visible = false; if (![...sentOf(game).values()].includes(sent)) { trips.drop(w.streak); wakes.delete(sent); } continue; }
        const long = Math.min(w.on, WAKE.long) * (1 - 0.7 * w.over);
        w.streak.visible = long > 0.2; w.streak.position.set(w.x, LOOKS.high - 0.05, w.z); w.streak.rotation.y = w.dir; w.streak.scale.set(WAKE.wide * (1 - w.over) ** 1.3, 1, long);
      }
      before = now;
      homes = homes.filter(h => {
        const q = (now - h.at) / HOME, at = game.people.get(h.by)?.shown; if (!at) return false;
        hush(h.by !== game.you); if (q >= 1) { trails.star(at, now, 0.6, null, 0.7); return false; }
        const goes = q * q, x = h.x + (at.x - h.x) * goes, z = h.z + (at.z - h.z) * goes, tail = Math.max(0, goes - 0.45), dir = Math.atan2(at.x - h.x, at.z - h.z);
        const g = next(false, 1, 1); turn.setFromEuler(new THREE.Euler(-Math.PI / 2, dir + Math.PI, 0, 'YXZ')); g.on.matrix.compose(spot.set(x, LOOKS.high, z), turn, size.setScalar(LOOKS.size * h.big * (1 - 0.35 * q))); g.on.matrixWorldNeedsUpdate = true;
        trails.streak({ x: h.x + (at.x - h.x) * tail, z: h.z + (at.z - h.z) * tail }, { x, z }, LOOKS.high - 0.04, s => 0.55 * h.big * s, s => s);
        return true;
      });
      faint = faint.filter(f => now - f.at < WAKE.stays);
      for (const f of faint) {
        const left = 1 - (now - f.at) / WAKE.stays; hush(f.by !== game.you);
        const g = next(false, 0.7 * left, 0.5 * left); turn.setFromEuler(new THREE.Euler(-Math.PI / 2, f.dir + Math.PI, 0, 'YXZ'));
        g.on.matrix.compose(spot.set(f.x, LOOKS.high - 0.02, f.z), turn, size.setScalar(f.size * (0.7 + 0.25 * left))); g.on.matrixWorldNeedsUpdate = true;
      }
      gashes = gashes.filter(g => now - g.at < GASH.ms);
      for (const g of gashes) {
        const q = (now - g.at) / GASH.ms, goes = 1 - (1 - Math.min(1, q * 2.4)) ** 3, long = GASH.long * goes, points: RibbonPoint[] = [], parts = 10; hush(g.by !== game.you);
        for (let i = 0; i <= parts; i++) { const s = i / parts, on = (s - 0.4) * long; points.push({ p: new THREE.Vector3(g.x + Math.sin(g.dir) * on, 0.45 + 0.35 * s, g.z + Math.cos(g.dir) * on), gone: s * long, age: 0.1 + 0.6 * q, wide: 0.4 * Math.sin(Math.PI * clamp(0.04 + 0.92 * s)) ** 1.4 * (1 - q) ** 0.8 }); }
        airOf(game).ribbon(points, 1, 0.4, tintOf('nightglass_shield', null));
      }
      trips.frame(now);
      for (const [id, m] of [...marks]) {
        const out = clamp((now - m.outAt) / (m.popped ? 190 : 260)); if (out >= 1) { marks.delete(id); continue; }
        if (m.outAt === Infinity) follow(m);
        hush(m.by !== game.you);
        const comes = 1 - (1 - clamp((now - m.at) / 160)) ** 3, scale = LOOKS.mark * (1.7 - 0.7 * comes) * (m.popped ? 1 + 0.9 * out : 1) * (m.high > 1 ? 1.7 : 1), strong = comes * (1 - out);
        const { on } = next(false, strong * 0.75, strong);
        on.matrix.compose(spot.set(m.x, m.high, m.z).add(TOWARD), EYE, size.setScalar(scale)); on.matrixWorldNeedsUpdate = true;
      }
      hush(false); trails.end(now);
      for (const kind of ['held', 'flat'] as const) for (let i = used[kind]; i < pool[kind].length; i++) pool[kind][i]!.on.visible = false;
    },
  };
}
/** A mark hangs so far in front of the middle of an enemy, toward the camera. */
const TOWARD = new THREE.Vector3(Math.sin(0.733), 0, Math.cos(0.733)).multiplyScalar(0.5);
