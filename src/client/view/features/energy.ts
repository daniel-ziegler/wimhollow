// The Kettle Drum's own move: Shift makes them jump with a raised fist and come down hard, and the ground sounds like the skin of a drum. It is laid over whatever the body does just then, so it goes with every weapon.
// What it stirs, shakes and does to enemies is `drum` in combat.ts, and its sound in ui/features/combat-sounds.ts.
import * as THREE from 'three';
import type { DrumNews } from '../../../rules/features/energy';
import { clamp, mix, smooth } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game, More, Pose } from '../../game';
import { airOf } from '../wind/wind';
import type { FeatureView, Scene } from './scene';
import { actor, fades } from '../../others';

/** The body at some moments, in milliseconds from when they come down. Lengths are in the figure's own units (42 tall). give: pressed together, or stretched below 0. fist: how high the free arm points. free: how much that arm follows. wide: how far each foot goes out. blade: how much higher the weapon is. */
const DRUM = [
  { at: -175, hop: 0, drop: 0, lean: 0, give: 0, fist: 0.2, free: 0, wide: 0, blade: 0, head: 0 },
  { at: -120, hop: 0, drop: 4, lean: 0.16, give: 0.12, fist: 0.5, free: 0.8, wide: 0.6, blade: 0.1, head: 0.1 },
  { at: -48, hop: 14, drop: -1, lean: -0.24, give: -0.16, fist: 1.45, free: 1, wide: 0.4, blade: 0.5, head: -0.2 },
  { at: 0, hop: 0, drop: 6.5, lean: 0.42, give: 0.24, fist: -0.95, free: 1, wide: 3, blade: 0.15, head: 0.2 },
  { at: 110, hop: 0, drop: 7, lean: 0.44, give: 0.15, fist: -1, free: 1, wide: 3, blade: 0.15, head: 0.05 },
  { at: 330, hop: 0, drop: -0.7, lean: -0.05, give: -0.04, fist: -0.5, free: 0.35, wide: 0.8, blade: 0.04, head: -0.04 },
  { at: 500, hop: 0, drop: 0, lean: 0, give: 0, fist: -0.4, free: 0, wide: 0, blade: 0, head: 0 },
] as const;
export type Key = { [K in keyof (typeof DRUM)[number]]: number };
const ENDS = DRUM.at(-1)!.at;
export function keyAt(ms: number, KEYS: readonly Key[] = DRUM): Key | null {
  const i = KEYS.findIndex(k => k.at > ms);
  if (i < 1) return null;
  const a: Key = KEYS[i - 1]!, b: Key = KEYS[i]!, q = (ms - a.at) / (b.at - a.at), t = b.at === 0 ? q * q : smooth(q);
  return Object.fromEntries(Object.keys(a).map(k => [k, mix(a[k as keyof Key], b[k as keyof Key], t)])) as Key;
}
export const NONE: More = { side: 0, x: 0, z: 0, give: 0, head: [0, 0, 0], free: { yaw: 0, elev: 0, far: 1, much: 0 }, feet: [[0, 0, 0, 0], [0, 0, 0, 0]] };
/** The same pose with this on top. */
export function over(pose: Pose | null, k: Key): Pose {
  const { more, blade, arms } = pose ?? {}, m = more ?? NONE, [l, r] = m.feet, { free } = m;
  // Whatever the body did before gives way to it, or both together would tip them over and push the weapon into the ground.
  const rest = (was = 0) => was * (1 - k.free);
  return {
    ...pose, hop: (pose?.hop ?? 0) + k.hop, drop: rest(pose?.drop) + k.drop, lean: rest(pose?.lean) + k.lean, bend: rest(pose?.bend), strikes: rest(pose?.strikes),
    ...(blade ? { blade: { ...blade, elev: blade.elev + k.blade, ...(blade.hands && { hands: { ...blade.hands, elev: blade.hands.elev + k.blade } }) } } : { arms: [{ up: mix(arms?.[0].up ?? 0, clamp((k.fist + 1) / 1.6) * 1.3, k.free), out: arms?.[0].out ?? 0 }, arms?.[1] ?? { up: 0, out: 0 }] as const }),
    more: { ...m, give: m.give + k.give, head: [m.head[0], m.head[1] + k.head, m.head[2]], free: { yaw: mix(free.yaw, 0.25, k.free), elev: mix(free.elev, k.fist, k.free), far: mix(free.far, 1.15, k.free), much: Math.max(free.much, k.free) }, feet: [[l[0] - k.wide, l[1], l[2], l[3]], [r[0] + k.wide, r[1], r[2], r[3]]] },
  };
}

/** The skin of the drum on the ground. Each wave: how much later it sets off, in milliseconds, how wide its line is as a share of it, how far it goes as a share of the reach, and its color. */
const WAVES = [{ late: 0, line: 0.2, far: 1, color: '#2f7fe0' }, { late: 0, line: 0.09, far: 1, color: '#f2faff' }, { late: 85, line: 0.09, far: 0.78, color: '#7cc4ff' }, { late: 170, line: 0.08, far: 0.52, color: '#7cc4ff' }];
const WAVE = 300, SKIN = { lasts: 240, color: '#a9d8ff', much: 0.5 };
type Flat = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
interface Beat { at: number; x: number; z: number; reach: number; waves: Flat[]; skin: Flat }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), beats: Beat[] = [], falls = new Map<number, { at: number; reach: number; hit: boolean }>();
  const flat = (shape: THREE.BufferGeometry, color: string, x: number, z: number, high: number): Flat => { const m = new THREE.Mesh(shape.rotateX(-Math.PI / 2), fades(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }))); m.position.set(x, high, z); m.renderOrder = 3; m.visible = false; group.add(m); return m; };
  const drop = ({ waves, skin }: Beat) => { for (const m of [...waves, skin]) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } };
  /** They are down on the ground again. */
  function lands(by: number, { x, z }: { x: number; z: number }, reach: number, now: number) {
    beats.push({ at: now, x, z, reach, skin: flat(new THREE.CircleGeometry(1, 48), SKIN.color, x, z, 0.07), waves: WAVES.map(({ line, color }, i) => flat(new THREE.RingGeometry(1 - line, 1, 64), color, x, z, 0.08 + i * 0.004)) });
    airOf(game).burst({ x, z, from: 0.4, far: reach + 0.3, at: now, ends: now + 260, high: 0.35 });
    fight.note({ t: 'drum', by, x, z, reach });
  }
  return {
    group,
    welcome() { beats.splice(0).forEach(drop); falls.clear(); },
    news(news) { const { by, falls: ms, reach } = news as unknown as DrumNews; falls.set(by, { at: performance.now() + ms, reach, hit: false }); },
    frame(now) {
      for (const [who, fall] of falls) {
        const person = game.people.get(who), k = person ? keyAt(now - fall.at) : null;
        if (!person || now - fall.at > ENDS || fight.down.has(who)) { falls.delete(who); continue; }
        if (!fall.hit && now >= fall.at) { fall.hit = true; actor(who); lands(who, person.shown, fall.reach, now); actor(null); }
        if (k) person.pose = over(person.pose, k);
      }
      for (let i = beats.length - 1; i >= 0; i--) {
        const b = beats[i]!, age = now - b.at, last = Math.max(...WAVES.map(w => w.late)) + WAVE;
        if (age >= last) { drop(b); beats.splice(i, 1); continue; }
        const s = clamp(age / SKIN.lasts); b.skin.visible = s < 1; b.skin.scale.setScalar(b.reach * (0.45 + 0.5 * (1 - (1 - s) ** 3))); b.skin.material.opacity = SKIN.much * (1 - s) ** 2;
        b.waves.forEach((m, n) => { const { late, far } = WAVES[n]!, q = (age - late) / WAVE; m.visible = q >= 0 && q < 1; if (m.visible) { m.scale.setScalar(0.3 + (b.reach * far - 0.3) * (1 - (1 - q) ** 3)); m.material.opacity = (n ? 0.95 : 0.6) * (1 - q ** 3); } });
      }
    },
  };
}
export const energy = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
