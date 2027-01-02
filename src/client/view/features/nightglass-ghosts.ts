// Ghosts of the Nightglass Shield, made of its light and not of glass. One flies out with the right click and waits where it comes to rest until its owner dashes to it. A large one is around the real shield while they fight.
// A smaller one hangs on every enemy that is marked, and breaks as the mark goes off. The rules are in rules/features/nightglass-shield.ts and sent.ts.
import * as THREE from 'three';
import { moveIn, WEAPONS } from '../../../rules/features/combat';
import { ARRIVES, DASHES, GHOST, MARK, type NightglassNews } from '../../../rules/features/nightglass-shield';
import { kindOf } from '../../../rules/features/kinds';
import { cameBy, goneAt, isThere, whereIs, type Sent } from '../../../rules/features/sent';
import { clamp, smooth } from '../../../rules/numbers';
import { fightOf, msOf, type Swing } from '../../fight';
import type { Game } from '../../game';
import { NIGHTGLASS, NIGHT_HIT, NIGHT_LIGHT } from '../../makings/nightglass';
import { fourOf } from '../../makings/mix';
import { elementsOf } from '../../elements';
import type { Element } from '../../../rules/features/build';
import { hush, share } from '../../others';
import { sentOf } from '../../sent';
import { tuned } from '../../tune';
import { auraShape, ghostEdge, ghostPane } from '../gear/nightglass-shield';
import { yours } from '../mountain/ground';
import { carriedOn, onShield } from '../people';
import { tintOf } from '../wind/looks';
import { airOf, type RibbonPoint } from '../wind/wind';
import { DarkTrips } from './dark-trips';
import { ThrowTrails } from './nightglass-throw';

const LOOKS = tuned('nightglass_shield', 'Its ghosts', { size: 1.5, high: 0.55, glass: 0.62, edge: 0.95, mark: 0.62 },
  { size: ['Size of the thrown one', 0.6, 3], high: ['How high it flies', 0.2, 1.2], glass: ['How strong its glass is', 0, 1], edge: ['How strong its edge is', 0, 1], mark: ['Size of a mark', 0.2, 1.5] });
/** Frost isn't an element of gear. */
const own = (e: string | null | undefined): Element | null => (e && e !== 'frost' ? e as Element : null);
/** Toward the camera, for what always shows its face. */
const EYE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0.733, 0, 'YXZ'));
/** The large shield of light around the real one while they fight. Tobias wanted one that moves along, and no copies left behind. size: at most so many times as large. It is as large as it has to be for its edge to end where the blow does. ahead: and at most so far further out than the real one, in tiles, so that it stays around it. opens, holds and closes: how long before a blow it grows, stays and shrinks again, ms. ease and fade: how soon it follows, and how soon it is gone, ms. */
const AURA = tuned('nightglass_shield', 'The large shield of light', { size: 3.2, ahead: 0.4, glass: 0.85, edge: 0.6, opens: 130, holds: 50, closes: 170, ease: 32, fade: 90 }, { size: ['How many times as large at most', 1, 5], ahead: ['How far out at most, tiles', 0, 2], glass: ['How strong its glass is', 0, 1], edge: ['How strong its edge is', 0, 1], opens: ['Grows before a blow, ms', 20, 300], holds: ['Stays after it, ms', 0, 300], closes: ['Shrinks again, ms', 30, 500], ease: ['How soon it follows, ms', 5, 120], fade: ['How soon it is gone, ms', 20, 400] });
/** While they turn and draw back, streaks of light run into the shield for the huge bash at the end, one every so many milliseconds, and it glows more and more. from: how far away they begin, and takes: how long each is on its way. */
const STREAKS = { every: 20, takes: 190, from: 1.35, wide: 0.13 };
/** And its rim crackles: a new jagged spark every so many milliseconds, each of which lasts so long, more and brighter ones the more it holds. Right before the bash the light is drawn in tight, and then all of it is let out. inhales: for how long, ms, and tight: how much smaller it gets. */
const CRACKLES = { every: 16, lasts: 75, wide: 0.075, inhales: 70, tight: 0.3 };
/** So long before the huge bash lands it sets off. */
const SETS = 20;
/** How much light the shield holds for the huge bash, from 0 to 1. It charges from the beginning of the turn until the bash sets off. */
export function chargeOf(swing: Swing, ms: number): number {
  const { moves } = WEAPONS.nightglass_shield, last = moves.length - 1, turned = moves[last - 1]!.time, all = turned + moves[last]!.contact - SETS;
  return swing.weapon !== 'nightglass_shield' ? 0 : swing.move === last - 1 ? clamp(ms / all) : swing.move === last && ms < all - turned ? clamp((turned + ms) / all) : 0;
}
/** How low its edge may come, in tiles, or the ground would cut it off. */
const FLOOR = 0.07;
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

/** As its owner gets to it, it breaks: a flash of its whole glass, its outline that grows out twice, splinters as far as it hurts, and the dark. near: a friend is there once they are shown so close to it, in tiles. late: and it never waits longer than this, in milliseconds. */
const BREAKS = { flash: 90, ms: 330, second: 70, grows: 1.5, near: 0.7, late: 700 };

/** A place that counts from the ground up, as everything in here does. The one of a joint counts from the sea, which is more on the mountain. */
const grounded = (place: THREE.Matrix4) => { const own = place.clone(); own.elements[13] = own.elements[13]! - yours.lift; return own; };

interface Ghost { on: THREE.Group; glass: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; edge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }
/** The large shield around somebody's. much: how strong it is. size: how many times as large. out: how far out from the real one. flash: how much light it has gathered. The others are what these go to. */
interface Aura { much: number; size: number; out: number; flash: number; goal: number; reach: number; open: number; lit: number; /** Where it was drawn last. */ on: THREE.Matrix4 | null }
interface Gash { by: number; at: number; x: number; z: number; dir: number }
interface Wake { streak: THREE.Group; from: { x: number; z: number }; last: number; came: boolean; over: number; x: number; z: number; dir: number; on: number; /** Whose it is, and how large. */ by: number; big: number; /** It isn't out any more. */ left?: true }
interface Home { by: number; at: number; x: number; z: number; big: number }
/** One whose owner is on the way to it. It stays where it was `at` that moment, until they are there. */
interface Held { sent: Sent; at: number }
interface Break { by: number; at: number; x: number; z: number; big: number }
interface Mark { by: number; imp: number | null; at: number; /** When it went off or ended. */ outAt: number; popped: boolean; x: number; z: number; high: number }

export function ghosts(game: Game) {
  const group = new THREE.Group(), fight = fightOf(game), pool: { held: Ghost[]; flat: Ghost[] } = { held: [], flat: [] }, auras = new Map<number, Aura>(), done = new WeakSet<Swing>(), marks = new Map<string, Mark>();
  let shapes: { pane: THREE.BufferGeometry; edge: THREE.BufferGeometry; heldPane: THREE.BufferGeometry; heldEdge: THREE.BufferGeometry; /** The outline of the one on an arm, and its middle. */ rim: { center: THREE.Vector3; points: THREE.Vector3[] } } | null = null, homes: Home[] = [], breaks: Break[] = [], gashes: Gash[] = [], faint: { at: number; x: number; z: number; dir: number; by: number; size: number }[] = [], before = 0, used = { held: 0, flat: 0 };
  const aura = auraShape(), made = () => shapes ??= { pane: ghostPane(), edge: ghostEdge(), heldPane: onShield(aura.pane), heldEdge: onShield(aura.edge), rim: outlineOf(onShield(ghostPane(true))) };
  /** held: it has the size and place of the one on an arm. The other one is around its own middle, and 1 is a tile. */
  const next = (held: boolean, glass: number, edge: number): Ghost => {
    const kind = held ? 'held' : 'flat', own = pool[kind], i = used[kind]++;
    let one = own[i];
    if (!one) {
      // The thrown one and the marks show through trees.
      const paint = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, depthTest: held, side: THREE.DoubleSide }), { pane, edge: rim, heldPane, heldEdge } = made();
      one = own[i] = { on: new THREE.Group(), glass: new THREE.Mesh(held ? heldPane : pane, paint(held ? NIGHT_LIGHT[1] : NIGHTGLASS.GLASS)), edge: new THREE.Mesh(held ? heldEdge : rim, paint(NIGHTGLASS.EDGE)) };
      one.glass.renderOrder = held ? 5 : 14; one.edge.renderOrder = held ? 6 : 15; one.on.matrixAutoUpdate = false; one.on.add(one.glass, one.edge); group.add(one.on);
    }
    one.on.visible = true; one.glass.material.vertexColors = held; one.glass.material.color.setHex(held ? NIGHT_LIGHT[1] : NIGHTGLASS.GLASS); one.edge.material.color.setHex(NIGHTGLASS.EDGE); one.glass.material.opacity = LOOKS.glass * glass * share(); one.edge.material.opacity = LOOKS.edge * edge * share();
    return one;
  };
  const trips = new DarkTrips(game), wakes = new Map<Sent, Wake>(), held = new Map<number, Held>(); group.add(trips.group);
  const trails = new ThrowTrails(); group.add(trails.group);
  const on = new THREE.Matrix4(), turn = new THREE.Quaternion(), spot = new THREE.Vector3(), size = new THREE.Vector3(), key = (by: number, imp: number | null) => `${by}:${imp}`;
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
  /** Somebody dashes to theirs. Nobody can use it any more, but it is there until they arrive. */
  const holds = (who: number, now: number) => { for (const [sent, w] of wakes) if (w.by === who && !w.left && !held.has(who)) held.set(who, { sent, at: now }); };
  const breaksFor = (who: number, now: number) => {
    const one = held.get(who); if (!one) return;
    held.delete(who); const at = whereIs(one.sent, one.at), big = fight.bigOf(who); breaks.push({ by: who, at: now, ...at, big });
    hush(who !== game.you);
    // The splinters end where it stops to hurt.
    trails.star(at, now, ARRIVES.wide * big / 1.5, null, 0.5); trails.star(at, now, ARRIVES.wide * big / 2.4, null, 0.8);
    for (let i = 0; i < 4; i++) trips.shards(at, one.sent.dir + i * Math.PI / 2, [NIGHTGLASS.EDGE, NIGHTGLASS.GLASS, ...NIGHT_HIT], 0.6);
    trips.puff(at, 15); hush(false);
    if (who === game.you) for (const imp of fight.imps.values()) if (fight.standing(imp) && Math.hypot(imp.x - at.x, imp.z - at.z) - kindOf(imp).target < ARRIVES.wide * big) fight.expects(imp, ARRIVES.damage);
  };
  return {
    group,
    welcome() { trails.clear(); held.clear(); breaks = []; homes = []; gashes = []; marks.clear(); auras.clear(); },
    news(m: NightglassNews, now: number) {
      const out = sentOf(game);
      // Your own flies already, and your dash has begun.
      if (m.t === 'sends') { if (m.by !== game.you) { out.set(m.by, { item: 'nightglass_shield', from: { x: m.x, z: m.z }, dir: m.dir, far: m.far, off: now, own: GHOST }); fight.note({ t: 'sends', by: m.by, x: m.x, z: m.z, dir: m.dir, n: 0 }); } }
      else if (m.t === 'dashes') { const at = game.people.get(m.by)?.shown; if (m.by !== game.you) { holds(m.by, now); out.delete(m.by); if (at) fight.note({ t: 'comes', by: m.by, x: at.x, z: at.z, dir: 0, n: 0 }); } }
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
        const spins = swing.move === moves.length - 2, crashes = swing.move === moves.length - 1, { reach = WEAPONS.nightglass_shield.reach } = moveIn(swing.weapon, swing.move);
        const turned = moves[moves.length - 2]!.time, sets = moves[moves.length - 1]!.contact - SETS, charged = chargeOf(swing, ms);
        if (swing.move < moves.length) {
          const a = auras.get(who) ?? auras.set(who, { much: 0, size: 1, out: 0, flash: 0, goal: 0, reach: 0, open: 0, lit: 0, on: null }).get(who)!, lands = smooth(clamp((ms - contact + AURA.opens) / AURA.opens)) * (1 - smooth(clamp((ms - contact - AURA.holds) / AURA.closes)));
          // All through the turn and until the last bash has landed it stays open.
          const open = spins ? smooth(clamp(ms / 110)) * (1 - 0.4 * smooth(clamp((ms - contact - 40) / 130))) : crashes && ms < contact ? 0.6 + 0.3 * smooth(clamp(ms / (sets - CRACKLES.inhales))) - CRACKLES.tight * smooth(clamp((ms - sets + CRACKLES.inhales + 30) / CRACKLES.inhales)) + (0.1 + CRACKLES.tight) * smooth(clamp((ms - sets + 20) / 35)) : lands;
          a.goal = spins || crashes && ms < contact + AURA.holds ? 1 : 0.35 + 0.65 * open; a.reach = reach; a.open = open; a.lit = charged > 0 ? charged : crashes && ms >= sets ? 1 - clamp((ms - contact - 60) / 200) : 0;
        }
        if (charged > 0) {
          joint.updateWorldMatrix(true, false); const since = charged * (turned + sets), held = grounded(joint.matrixWorld);
          hush(who !== game.you);
          // Streaks of light run into it from all around, more and more of them.
          const e = held.elements, mx = e[12]!, my = Math.max(0.35, e[13]!), mz = e[14]!;
          for (let n = Math.floor(since / STREAKS.every); n >= 0 && since - n * STREAKS.every < STREAKS.takes; n--) {
            const q = (since - n * STREAKS.every) / STREAKS.takes, begins = n * STREAKS.every / (turned + sets), a = n * 2.4 + swing.at % 7, up = Math.sin(n * 1.7) * 0.6, far = STREAKS.from * (0.75 + 0.5 * begins), head = far * (1 - q) ** 1.4, tail = Math.min(far, head + 0.55 * (0.4 + q)), points: RibbonPoint[] = [];
            for (let i = 0; i <= 6; i++) { const r = tail + (head - tail) * i / 6, b = a + r * 0.55; points.push({ p: new THREE.Vector3(mx + Math.sin(b) * r, Math.max(0.08, my + up * r), mz + Math.cos(b) * r), gone: r, age: 0.1, wide: STREAKS.wide * (0.6 + 0.6 * begins) * (i / 6) ** 0.7 }); }
            airOf(game).ribbon(points, (0.45 + 0.55 * begins) * Math.min(1, q * 4), 0.2 + n * 0.13 % 0.6, tintOf('nightglass_shield', null));
          }
          // Sparks jump along the edge of the large shield, wherever it is.
          const lit = auras.get(who); if (lit?.on) {
            const { points: rim } = made().rim;
            for (let n = Math.floor(since / CRACKLES.every); n >= 0 && since - n * CRACKLES.every < CRACKLES.lasts; n--) {
              const begins = n * CRACKLES.every / (turned + sets); if (chance(n) > 0.25 + begins * 1.1) continue;
              const q = (since - n * CRACKLES.every) / CRACKLES.lasts, first = Math.floor(chance(n + 0.3) * rim.length), long = 3 + Math.round(5 * begins), points: RibbonPoint[] = []; let gone = 0;
              for (let i = 0; i <= long; i++) { const out = 1 + (i && i < long ? 0.05 + 0.3 * chance(n * 3.1 + i) * (0.5 + begins) : 0); const p = rim[(first + i) % rim.length]!.clone().sub(made().rim.center).multiplyScalar(out).add(made().rim.center).applyMatrix4(lit.on); p.y = Math.max(FLOOR, p.y); if (i) gone += p.distanceTo(points[i - 1]!.p); points.push({ p, gone, age: 0.05, wide: CRACKLES.wide * (0.6 + 0.9 * begins) * (i % 2 ? 1 : 0.55) * (1 - q) }); }
              airOf(game).ribbon(points, 1 - 0.5 * q, 0.4, tintOf('nightglass_shield', null));
            }
          }
          hush(false);
        }
        if (swing.move === DASHES && !done.has(swing)) { done.add(swing); if (who === game.you) holds(who, now); hush(who !== game.you); trips.begin(who, TRIP, Math.max(TRIP.comes, (swing.holds ?? 0) + contact / swing.quick)); hush(false); }
      }
      for (const h of fight.happened) if (h.t === 'arrives' && h.by === game.you) breaksFor(h.by, now);
      for (const [who, { sent, at: since }] of held) {
        const at = game.people.get(who)?.shown, to = whereIs(sent, since);
        if (now - since > BREAKS.late || (who !== game.you && at && Math.hypot(at.x - to.x, at.z - to.z) < BREAKS.near)) { if (who !== game.you) fight.note({ t: 'arrives', by: who, ...to, dir: 0, n: 0 }); breaksFor(who, now); }
      }
      for (const h of fight.happened) {
        if (h.t !== 'hit' || h.weapon !== 'nightglass_shield') continue;
        // Your own hit breaks the mark at once, and the server's word for it comes later.
        const mark = h.by === game.you ? marks.get(key(h.by, h.imp)) : undefined; if (mark && mark.outAt === Infinity && now - mark.at > 60) { const imp = fight.imps.get(h.imp); if (imp) fight.expects(imp, MARK.damage); pop(mark, now, h.dir, own(elementsOf(game).nth(h.by, fight.swings.get(h.by)?.move ?? 0))); }
        if (h.far) { hush(h.by !== game.you); trails.star(h, now, 1.15, h.dir); trips.shards(h, h.dir, NIGHT_HIT, 0.6); hush(false); continue; }
        if (fight.swings.get(h.by)?.move !== DASHES) continue;
        hush(h.by !== game.you); gashes.push({ by: h.by, at: now, x: h.x, z: h.z, dir: h.dir }); trips.drags(h, h.dir, 7); trips.shards(h, h.dir, NIGHT_HIT, 0.6); hush(false);
      }
      // One large shield of light around the real one. It goes wherever that goes, and as a blow lands its edge is where the blow ends.
      const eases = 1 - Math.exp(-Math.min(60, now - before) / AURA.ease), fades = 1 - Math.exp(-Math.min(60, now - before) / AURA.fade);
      for (const [who, a] of auras) {
        const at = game.people.get(who)?.shown, joint = carriedOn.get(who)?.joint, swing = fight.swings.get(who);
        if (!at || !joint || fight.down.has(who)) { auras.delete(who); continue; }
        if (swing?.weapon !== 'nightglass_shield' || swing.move >= moves.length || !fight.busy(who, now)) { a.goal = a.open = a.lit = 0; }
        a.much += (a.goal - a.much) * (a.goal > a.much ? eases : fades); a.flash += (a.lit - a.flash) * eases;
        if (a.much < 0.02 && !a.goal) { auras.delete(who); continue; }
        joint.updateWorldMatrix(true, false); const held = straight(grounded(joint.matrixWorld)), rim = made().rim; spot.copy(rim.center).applyMatrix4(held);
        const ox = spot.x - at.x, oz = spot.z - at.z, off = Math.hypot(ox, oz) || 1, ux = ox / off, uz = oz / off; let half = 0;
        for (const p of rim.points) { size.copy(p).applyMatrix4(held).sub(spot); half = Math.max(half, size.x * ux + size.z * uz); }
        const own = fight.bigOf(who), wants = Math.max(1.5, Math.min(AURA.size * own, (a.reach * own - off - AURA.ahead * a.open) / Math.max(0.05, half))); a.size += (1.3 + (wants - 1.3) * a.open - a.size) * eases;
        const big = a.size, goes = a.open * Math.max(0, Math.min(AURA.ahead, a.reach * own - off - half * big)); a.out += (goes - a.out) * eases;
        hush(who !== game.you);
        const one = next(true, AURA.glass * a.much * (1 + 1.3 * a.flash), a.much * (AURA.edge + (1 - AURA.edge) * a.flash));
        if (a.flash > 0.02) { one.edge.material.color.lerp(CORE, 0.8 * a.flash); one.glass.material.color.lerp(CORE, 0.7 * a.flash); }
        // Only its face grows. As deep as it is wide it would look like a bent bowl from the side.
        on.copy(held).multiply(MOVE.makeTranslation(rim.center)).scale(size.set(big, big, Math.min(big, 1.2))).multiply(MOVE.makeTranslation(-rim.center.x, -rim.center.y, -rim.center.z));
        let low = Infinity; for (const p of rim.points) low = Math.min(low, size.copy(p).applyMatrix4(on).y);
        on.elements[13] = on.elements[13]! + Math.max(0, FLOOR - low);
        on.elements[12] = on.elements[12]! + ux * a.out; on.elements[14] = on.elements[14]! + uz * a.out; one.on.matrix.copy(on); one.on.matrixWorldNeedsUpdate = true; (a.on ??= new THREE.Matrix4()).copy(on);
        hush(false);
      }
      // The one that they threw. It lies flat with its point ahead as it flies, and stands up where it waits.
      const out: [number, Sent, number][] = [...sentOf(game)].map(([who, sent]) => [who, sent, now]); for (const [who, { sent, at }] of held) out.push([who, sent, at]);
      const there = new Set(out.map(([, sent]) => sent));
      for (const [who, sent, when] of out) {
        if (sent.item !== 'nightglass_shield') continue;
        const { x, z } = whereIs(sent, when), on = cameBy(sent, when), flown = sent.far / sent.own.fast * 1000, waits = when - sent.off < flown ? 0 : now - sent.off - flown, up = smooth(clamp(waits / 160)), lands = waits > 0 ? 1 - smooth(clamp(waits / LANDS.ms)) : 0, opens = 0.6 + 0.4 * clamp((now - sent.off) / 90);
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
        if (!wake.came && isThere(sent, when)) { wake.came = true; trips.puff({ x, z }, 9); trips.shards({ x, z }, sent.dir, NIGHT_HIT, 0.55); trails.star({ x, z }, now, 1); }
        const strong = isThere(sent, when) ? 1 - clamp(waits / 150) : 1, long = Math.min(on, 3.4) * strong;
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
        if (!w.left && !there.has(sent)) { w.left = true; if (now >= goneAt(sent) - 100 && !breaks.some(b => b.by === w.by) && !fight.down.has(w.by)) homes.push({ by: w.by, at: now, x: w.x, z: w.z, big: w.big }); }
        // It stays for a moment after it has come to rest, or after somebody has followed it.
        if (w.came || !there.has(sent)) w.over += Math.min(50, now - before) / WAKE.stays;
        if (w.over >= 1) { w.streak.visible = false; if (!there.has(sent)) { trips.drop(w.streak); wakes.delete(sent); } continue; }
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
      breaks = breaks.filter(b => now - b.at < BREAKS.ms + BREAKS.second);
      for (const b of breaks) {
        hush(b.by !== game.you); spot.set(b.x, LOOKS.high + 0.3, b.z); const ms = now - b.at, size1 = LOOKS.size * b.big;
        if (ms < BREAKS.flash) { const g = next(false, 1.6, 1); g.glass.material.color.setHex(NIGHT_LIGHT[2]); g.on.matrix.compose(spot, EYE, size.setScalar(size1 * (1.15 + 0.5 * ms / BREAKS.flash))); g.on.matrixWorldNeedsUpdate = true; }
        for (const late of [0, BREAKS.second]) {
          const q = (ms - late) / BREAKS.ms; if (q < 0 || q >= 1) continue;
          const left = (1 - q) ** 1.3, g = next(false, 0.5 * left, left); g.on.matrix.compose(spot, EYE, size.setScalar(size1 * (1 + BREAKS.grows * (1 - (1 - q) ** 3)) * (late ? 0.75 : 1))); g.on.matrixWorldNeedsUpdate = true;
        }
      }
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
const CORE = new THREE.Color(NIGHT_LIGHT[2]), MOVE = new THREE.Matrix4();
/** The same place without what stretches an arm or a body, which would bend whatever is large and hangs on it. */
const turnedBy = new THREE.Quaternion(), placed = new THREE.Vector3(), sized = new THREE.Vector3(), bare = new THREE.Matrix4();
function straight(place: THREE.Matrix4): THREE.Matrix4 {
  // Its long side and its face keep their directions, as the real one shows them.
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(); place.extractBasis(x, y, z); const big = Math.cbrt(x.length() * y.length() * z.length());
  y.normalize(); x.addScaledVector(y, -x.dot(y)).normalize(); z.crossVectors(x, y);
  turnedBy.setFromRotationMatrix(bare.makeBasis(x, y, z)); return place.compose(placed.setFromMatrixPosition(place), turnedBy, sized.setScalar(big));
}
/** The same number from 0 to 1 for the same spark in every picture. */
const chance = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); };
function outlineOf(shape: THREE.BufferGeometry) {
  const at = shape.getAttribute('position'), points = Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i)); shape.computeBoundingBox(); shape.dispose();
  return { center: shape.boundingBox!.getCenter(new THREE.Vector3()), points };
}
/** A mark hangs so far in front of the middle of an enemy, toward the camera. */
const TOWARD = new THREE.Vector3(Math.sin(0.733), 0, Math.cos(0.733)).multiplyScalar(0.5);
