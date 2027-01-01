// The small cave that comes up where a solved puzzle was. From outside it is a mound with a door. Once you are inside, the mound goes from your picture and everything around the room is dark.
import * as THREE from 'three';
import { Batch, custom, inkFill, inkLine, inkGlow, line, marks, SOLID } from '../ink';
import { join } from '../shapes';
import { CAVE, caveIn, FRONT, hasCave, INSIDE, isInside, TIMES, type Old } from '../../../rules/cave';
import type { ThingState } from '../../../rules/things';
import { oldOn, oldStates } from '../../old-puzzles';
import { bare } from '../discs';
import { groundAt } from '../mountain/ground';
import { clamp } from '../../../rules/numbers';
import type { Game } from '../../game';
import { CRYSTAL, hill, inside, whirl } from './cave-shapes';
import { frame, HINGE, leaf, porch } from './cave-gate';
import { apart, ROCK_MOSS, rockPaint } from './cave-rock';
import { clods, flying, spark, topOf } from './ancient';
import { BrokenGround } from './broken-ground';
import { LAMPLIGHT, type Lamp } from '../sky';
import type { FeatureView, Near, Scene } from './scene';
import { fly, shardShape } from '../../shards';

/** Screen height of a tile of depth and of a tile of height. */
const SIN = 0.6428, COS = 0.766;
/** The door, in milliseconds: when it begins to open once the cave has come up, how long that takes, and how fast it shuts again behind you. */
const WAITS = 250, TAKES = 2200, SHUTS = 600;
/** How it comes out of the ground where its puzzle sank, as in puzzle.ts, how it goes again once you have stepped out and its door has shut, and how far down it begins. */
const COMES = { waits: 300, takes: 3300 }, GOES = { waits: 800, takes: 2400 }, DEEP = 3.7;
/** How long it takes to get dark around you when you come in. */
const DARKENS = 320;

/** A number that is always the same for `n`, from 0 to 1. */
const mixed = (n: number) => { const s = Math.sin(n * 91.7 + 47.3) * 43758.5; return s - Math.floor(s); };
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
/** How long the light runs through the room after the crystal has opened. */
const BURSTS = 1100;
/** The machine's moving parts. They turn slowly all the time. Once somebody opens the crystal they whirl faster and faster, light rises around it, and then it bursts out. */
function works({ rings, cogs, gem, shards }: ReturnType<typeof inside>['moving']) {
  const group = new THREE.Group(), { x, y, z } = CRYSTAL, solid = (s: THREE.BufferGeometry) => { const b = new Batch(s); group.add(b.group); return b; }, bright = (s: THREE.BufferGeometry) => { const b = new Batch(s, true); group.add(b.group); return b; };
  const hoops = rings.map(solid), wheels = cogs.map(c => ({ ...c, batch: solid(c.shape) })), heart = bright(gem), bits = shards.map(s => ({ ...s, batch: bright(s.shape) })), sparks = new THREE.InstancedMesh(spark(), inkGlow(), 34);
  // Without shadows, unlike a Batch: so many of them would look like dirt on the floor.
  sparks.frustumCulled = false; group.add(sparks);
  const light = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const bands = whirl(), outer = new THREE.Mesh(bands, light(0x7fe6ff)), inner = new THREE.Mesh(bands, light(0xeaffff)), wave = new THREE.Mesh(shardShape(), light(0xeaffff)); // splinters of light over the floor
  wave.rotation.x = -Math.PI / 2; wave.scale.setScalar(2); wave.material.opacity = 1;
  for (const m of [outer, inner, wave]) { m.frustumCulled = false; m.position.set(x, 0, z); group.add(m); }
  const turn = new THREE.Quaternion(), place = (a: number, b: number, c: number, q: THREE.Quaternion, size = 1) => new THREE.Matrix4().compose(new THREE.Vector3(a, b, c), q, new THREE.Vector3(size, size, size));
  const about = (ax: number, ay: number, az: number, angle: number) => turn.clone().setFromAxisAngle(new THREE.Vector3(ax, ay, az).normalize(), angle);
  let angle = 0;
  return {
    group,
    /** ms: since somebody opened it, or Infinity. Returns how bright the room is, from 0. */
    frame(now: number, elapsed: number, ms: number): number {
      const f = clamp(ms / TIMES.whirls), whirls = ms < TIMES.whirls, after = ms - TIMES.whirls, fades = whirls ? 0 : 1 - clamp(after / 1600), fast = whirls ? f * f : fades * fades;
      angle += Math.min(100, elapsed) / 1000 * (0.55 + 15 * fast);
      const lift = 0.26 * (whirls ? ease(f * 1.4) : 1 - ease(after / 1300)), high = y + lift + Math.sin(now / 900) * 0.035, pops = after > 0 && after < 500 ? Math.sin(after / 500 * Math.PI) * 0.6 : 0;
      hoops.forEach((b, i) => b.place([place(x, y + lift * 0.6, z, about(i ? 0.5 : -0.35, 1, i ? -0.3 : 0.25, angle * (i ? -0.8 : 0.62)))]));
      wheels.forEach(({ batch, at }, i) => batch.place([place(...at, about(0, 1, 0, angle * (i ? -0.55 : 0.25)))]));
      heart.place([place(x, high, z, about(0, 1, 0, angle * 1.3), 1 + 0.18 * f * (whirls ? 1 : fades) + pops)]);
      bits.forEach(({ batch, far, up }, i) => { const a = angle * (1 + 0.15 * i) + i * 2.4, out = far * (1 + 0.9 * fast); batch.place([place(x + Math.sin(a) * out, high + up * (1 - 0.35 * fast) + Math.sin(now / 700 + i) * 0.03, z + Math.cos(a) * out, about(0.4, 1, 0.2, a * 2), 1 + 0.5 * fast)]); });
      const shown = whirls ? ease((f - 0.08) / 0.35) : 1 - clamp(after / 260), grows = whirls ? 0.25 + 0.75 * ease(f / 0.6) : 1 + after / 500;
      outer.visible = inner.visible = shown > 0 && ms < Infinity;
      if (outer.visible) {
        outer.material.opacity = 0.62 * shown; inner.material.opacity = 0.85 * shown;
        outer.rotation.y = angle * 0.9; inner.rotation.y = angle * 1.25 + 0.7;
        outer.scale.set(1.12, grows, 1.12); inner.scale.set(0.72, grows * 1.02, 0.72);
      }
      const bursts = after > 0 && after < BURSTS, wide = bursts ? after / BURSTS : 0;
      wave.position.y = 0.2; fly(wave, after > 0 ? after / (BURSTS * 0.6) : -1, 0, 0.4);
      // Sparks come in from the floor all around, and fly out again at the end.
      sparks.visible = ms !== Infinity && after < BURSTS;
      if (sparks.visible) Array.from({ length: 34 }, (_, i) => {
        if (bursts) { const a = i * 2.4 + angle * 0.1, t = 1 - (1 - wide) ** 2, out = 0.2 + t * (0.9 + 1.2 * mixed(i)); return place(x + Math.sin(a) * out, y + 0.2 + t * (mixed(i + 50) * 1.5 - 0.6) - wide * wide * 0.7, z + Math.cos(a) * out * 0.8, about(1, 1, 0, now / 200 + i), 1.7 * (1 - wide) + 0.001); }
        const t = (ms / (1500 - 700 * f) + mixed(i)) % 1, a = i * 2.4 + t * 5 + angle * 0.35, out = 1.75 * (1 - t) ** 0.8 + 0.1;
        return place(x + Math.sin(a) * out, 0.15 + (high - 0.15) * t * t, z + Math.cos(a) * out, about(1, 1, 0, now / 200 + i), 1.5 * Math.min(1, t * 6, (1 - t) * 6) * ease(f * 5) + 0.001);
      }).forEach((m, i) => { sparks.setMatrixAt(i, m); sparks.instanceMatrix.needsUpdate = true; });
      return (whirls ? f : fades) * 0.6 + (bursts ? (1 - wide) * 0.8 : 0);
    },
  };
}
/** Everything around the room, dark as the earth. It lies on the ground and is drawn over all else. */
function darkness(show: THREE.IUniform<number>) {
  const g = new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, custom(/* glsl */`out vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }`, /* glsl */`in vec2 vAt; uniform float uShow;
float cut(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
float cuts(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(cut(i), cut(i + vec2(1, 0)), f.x), mix(cut(i + vec2(0, 1)), cut(i + vec2(1, 1)), f.x), f.y); }
void main() { vec2 p = vec2(vAt.x, vAt.y - (${INSIDE.z.toFixed(2)})); float w = ${(INSIDE.wide + 0.28).toFixed(2)}, d = ${(INSIDE.deep + 0.42).toFixed(2)};
  // The room as the screen shows it: its floor, and above that as much of the picture as its walls take.
  float k = max(0., 1. - p.x*p.x/(w*w)), side = sqrt(k), high = 2.62*${(COS / SIN).toFixed(4)}*smoothstep(0., .55, side);
  float front = p.y - d*side, back = -(p.y + d*side + high), wide = (abs(p.x) - w)*1.;
  float far = max(max(front, back)*.72, wide);
  float porch = max(abs(p.x) - .8, p.y - ${(INSIDE.deep + 0.62).toFixed(2)}); if (p.y > 0.) far = min(far, porch);
  far += .22*(cuts(p*2.3) - .5);
  float a = smoothstep(-.22, .16, far);
  vec3 earth = mix(vec3(.0125, .0085, .0235), vec3(.0055, .004, .012), smoothstep(1.5, 6., length(p*vec2(.8, 1.) + vec2(0., 1.4))));
  float pebble = smoothstep(.72, .78, cuts(p*1.35 + 9.))*smoothstep(6., 3., length(p + vec2(0., 1.4))); earth = mix(earth, vec3(.021, .015, .036), pebble);
  o = vec4(screen(earth), a*uShow); }`, { uShow: show }, { transparent: true, depthTest: false, depthWrite: false, stencilWrite: false }));
  mesh.renderOrder = 60; mesh.frustumCulled = false;
  return mesh;
}

type Ground = 'green' | 'purple' | 'snow';
/** Turns everything green on it into the purple of the Mushroom Hollow's grass, or the mountain's snow, lighter or darker as it was. */
function tinted(shape: THREE.BufferGeometry, ground: Exclude<Ground, 'green'>) {
  const c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  for (const name of ['aDeep', 'color', 'aPale']) {
    const tones = shape.getAttribute(name);
    for (let i = 0; i < tones.count; i++) {
      // Some tones carry a mark for the shader on top, a whole 2 or more, which stays.
      const at = [tones.getX(i), tones.getY(i), tones.getZ(i)], marks = at.map(v => (v > 1.5 ? Math.floor(v / 2) * 2 : 0));
      c.setRGB(at[0]! - marks[0]!, at[1]! - marks[1]!, at[2]! - marks[2]!).getHSL(hsl, THREE.SRGBColorSpace);
      if (hsl.h < 0.17 || hsl.h > 0.46 || hsl.s < 0.12) continue;
      if (ground === 'snow') c.setHSL(0.6, 0.3, Math.min(0.97, 0.62 + hsl.l * 0.55), THREE.SRGBColorSpace);
      else c.setHSL(0.775 - (hsl.h - 0.3) * 0.35, hsl.s * 0.62, Math.min(0.82, hsl.l * 1.12), THREE.SRGBColorSpace);
      tones.setXYZ(i, c.r + marks[0]!, c.g + marks[1]!, c.b + marks[2]!);
    }
  }
}
/** The shapes of every cave, made once each. */
const paints = { green: rockPaint(ROCK_MOSS.green, true, marks(SOLID)), purple: rockPaint(ROCK_MOSS.purple, true, marks(SOLID)), snow: rockPaint(ROCK_MOSS.snow, true, marks(SOLID)), inside: rockPaint(ROCK_MOSS.purple, false, marks(SOLID)), floor: rockPaint(ROCK_MOSS.purple, false) } as const;
const joined = (shapes: THREE.BufferGeometry[]) => join(shapes);
const split = (shapes: THREE.BufferGeometry[]) => { const { rock, rest } = apart(shapes); return { rock, solid: rest }; };
const mounds = new Map<Ground, { rock: THREE.BufferGeometry; solid: THREE.BufferGeometry; glow: THREE.BufferGeometry }>();
const moundOn = (ground: Ground) => { let made = mounds.get(ground); if (!made) { const around = frame(), solid = [...hill(), ...around.solid]; if (ground !== 'green') for (const s of solid) tinted(s, ground); mounds.set(ground, made = { ...split(solid), glow: joined(around.glow) }); } return made; };
const makeGate = () => { const both = ({ solid, glow }: ReturnType<typeof leaf>) => ({ solid: joined(solid), glow: joined(glow) }); return { leaves: [-1, 1].map(s => ({ s, ...both(leaf(s)) })), porch: (({ solid, glow }) => ({ ...split(solid), glow: joined(glow) }))(porch()) }; };
let gate: ReturnType<typeof makeGate> | null = null;
const makeRest = () => { const i = inside(); const ground = apart(i.ground), solid = apart(i.solid); return { ground: ground.rest, solid: solid.rest, walls: ground.rock, rock: solid.rock, glow: joined(i.glow), moving: i.moving }; };
let rest: ReturnType<typeof makeRest> | null = null;
function one(game: Game, at: Old) {
  const group = new THREE.Group(), out = new THREE.Group(), within = new THREE.Group(), show = { value: 0 };
  const lamps: Lamp[] = [];
  /** The gate's two leaves, and what shows behind them once they open. */
  const leaves = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * HINGE.x, 0, HINGE.z); return g; }), behind = new THREE.Group(), nudge = { x: 0, z: 0 };
  /** Whether there was none when you last looked, and since when it comes up, if you saw that. */
  let none = false, comes: number | null = null;
  /** Since when it goes back into the ground, if you saw that. */
  let stood = false, goes: number | null = null;
  const earth = clods().map(c => new Batch(c)), broken = new BrokenGround(at.x, at.z, topOf(at), true);
  // It is the very earth that the puzzle sank into, so it lies as it did there (rising.ts).
  broken.mesh.rotation.y = -FRONT; broken.mesh.renderOrder = 0.6;
  let made = false, shut = false, opened: number | null = null;
  /** Whether you saw the crystal before anyone had opened it, and since when it whirls. */
  let whole = false, whirls: number | null = null, moving: ReturnType<typeof works> | null = null;
  const make = () => {
    made = true;
    const here = new THREE.Matrix4(), one = (shape: THREE.BufferGeometry, paint: THREE.Material | false = false) => { const b = new Batch(shape, paint, line, true); b.place([here]); return b.group; };
    const plain = (s: THREE.BufferGeometry, paints: THREE.Material[]) => paints.map(p => { const m = new THREE.Mesh(s, p); m.frustumCulled = false; return m; });
    const { map } = game.land, high = groundAt(at.x, at.z) && groundAt(at.x, at.z) + 0.18, kind: Ground = (map.wild?.hollow?.(at.x, at.z) ?? 0) > 0.5 ? 'purple' : map.wild?.beyond?.(at.x, at.z) ? 'snow' : 'green', o = moundOn(kind), i = (rest ??= makeRest()); out.add(one(o.solid), one(o.rock, paints[kind]), ...plain(o.glow, [inkGlow(marks(SOLID))]));
    gate ??= makeGate(); behind.add(one(gate.porch.solid), one(gate.porch.rock, paints.inside), ...plain(gate.porch.glow, [inkGlow()]));
    gate.leaves.forEach((l, k) => leaves[k]!.add(one(l.solid), ...plain(l.glow, [inkGlow()]))); out.add(...leaves, behind);
    within.add(...plain(i.ground, [inkFill(), inkLine()]), ...plain(i.walls, [paints.floor, inkLine()]), one(i.solid), one(i.rock, paints.inside), ...plain(i.glow, [inkGlow()]), (moving = works(i.moving)).group, darkness(show));
    group.add(out, within, broken.mesh, ...earth.map(e => e.group));
    group.position.set(at.x, high, at.z); group.rotation.y = FRONT;
  };
  return {
    group, lamps, nudge,
    welcome() { shut = none = stood = false; whole = false; opened = comes = whirls = goes = null; },
    frame(now: number, elapsed: number, state: ThingState | undefined, near?: Near) {
      const is = hasCave(state) && caveIn(state) !== CAVE.goes;
      if (is) { stood = true; goes = null; } else if (stood) { stood = false; goes = now; }
      if (goes !== null && now - goes > GOES.waits + GOES.takes + 700) goes = null;
      // Until it is all the way down it still looks as it did, but its door comes up again at once.
      const there = is || goes !== null, cave = is ? caveIn(state) : CAVE.given, open = there && cave >= CAVE.open, shows = there && (near?.(at.x, at.z, 6) ?? true);
      lamps.length = 0; nudge.x = nudge.z = 0; group.visible = shows;
      if (there && !open) { shut = true; opened = null; } else if (shut) { shut = false; opened = now; }
      if (!there || cave < CAVE.whirls) { whole = true; whirls = null; } else if (whole) { whole = false; whirls = now; }
      if (!there) { none = true; comes = null; } else if (none) { none = false; comes = now; }
      if (!shows) { show.value = 0; return; }
      if (!made) make();
      // The ground of the mountain is a little uneven, so there it stands a little higher.
      if (group.position.y) bare(at.x, at.z, 3.9);
      const isIn = game.me ? isInside(at, game.me.shown) : false, t = !open ? 0 : goes !== null ? 1 - ease((now - goes) / SHUTS) : opened === null ? 1 : clamp((now - opened - WAITS) / TAKES);
      out.visible = !isIn; within.visible = isIn;
      show.value = isIn ? Math.min(1, show.value + elapsed / DARKENS) : 0;
      // Nobody sees in while it is shut, so nothing is drawn there.
      behind.visible = t > 0;
      // It shakes a little while it comes and goes.
      const ms = comes === null ? Infinity : now - comes, down = goes === null ? 0 : clamp((now - goes - GOES.waits) / GOES.takes), up = clamp((ms - COMES.waits) / COMES.takes) * (1 - down), rises = up > 0 && up < 1, shakes = rises ? 0.03 : 0;
      // It pushes up slowly at first, and leans a little on the way.
      out.position.set(Math.sin(now / 23) * (rises ? 0.03 : 0), -DEEP * (1 - up * up * (3 - 2 * up)), 0); out.rotation.z = rises ? Math.sin(up * Math.PI) * 0.03 * Math.sin(now / 260) : 0;
      out.visible = !isIn && up > 0;
      earth.forEach((batch, k) => batch.place(comes === null && goes === null ? [] : flying(70, k, goes === null ? ms : now - goes, goes === null ? COMES : GOES, 0, -0.6, a => 1 / Math.hypot(Math.sin(a) / 3.3, Math.cos(a) / 2.8))));
      // It pushes up through the earth that its puzzle left open, which closes around its foot. The ground opens once more when it goes.
      const since = now - (goes ?? 0) - GOES.waits, gapes = isIn ? 0 : goes !== null ? ease(since / 600) * (1 - ease((since - GOES.takes + 500) / 1100)) : comes !== null ? 1 - ease((ms - COMES.waits - COMES.takes + 900) / 1500) : 0;
      broken.show(gapes, gapes * 0.95, group.position.y && group.position.y - 0.18, group.position.y ? -0.18 : 0);
      leaves.forEach((l, k) => { l.rotation.y = (k ? 1 : -1) * HINGE.turns * ease(t); });
      nudge.x = Math.sin(now / 21) * shakes; nudge.z = Math.sin(now / 17) * shakes;
      const shines = isIn && moving ? moving.frame(now, elapsed, whirls === null ? Infinity : now - whirls) : 0;
      if (isIn) lamps.push({ x: at.x, y: group.position.y + CRYSTAL.y, z: at.z, wide: 6 + 3 * shines, color: LAMPLIGHT.mint });
      else if (t > 0 && up > 0) lamps.push({ x: at.x + 2.2 * Math.sin(FRONT), y: group.position.y + 1, z: at.z + 2.2 * Math.cos(FRONT), wide: 3 * t, color: LAMPLIGHT.mint });
    },
  };
}
function live(game: Game): Scene {
  const caves = oldOn(game.land.map).map(at => ({ at, ...one(game, at) })), group = new THREE.Group(), lamps: Lamp[] = [], nudge = { x: 0, z: 0 };
  if (caves.length) {
    // Hidden, so that the browser builds the paint of their stone behind the loading screen (shaders.ts).
    const none = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), ahead = [new THREE.InstancedMesh(none, paints.green, 1), new THREE.Mesh(none, paints.floor)]; for (const m of ahead) m.visible = false;
    group.add(...ahead, ...caves.map(c => c.group));
    // Their shapes take a quarter of a second, which would stop the picture just as the first cave comes up. So they are made ahead, one after the other, while people look around.
    [() => moundOn('green'), () => (gate ??= makeGate()), () => (rest ??= makeRest())].forEach((make, i) => setTimeout(make, 5000 + i * 1500));
  }
  return {
    group, grounded: true, lamps, nudge,
    welcome() { for (const c of caves) c.welcome(); },
    frame(now, elapsed, near) {
      lamps.length = 0; nudge.x = nudge.z = 0;
      if (!caves.length) return;
      const states = oldStates(game);
      for (const c of caves) { c.frame(now, elapsed, states.get(c.at.id), near); lamps.push(...c.lamps); nudge.x += c.nudge.x; nudge.z += c.nudge.z; }
    },
  };
}
const nothing = { look: () => null, draw: () => ({}) };
export const cave = { shapes: { spirit_cave: nothing, cave_stone: nothing }, live } satisfies FeatureView;
