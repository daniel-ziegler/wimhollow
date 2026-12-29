// The small cave that comes up where a solved puzzle was. From outside it is a mound with a door. Once you are inside, the mound goes from your picture and everything around the room is dark.
import * as THREE from 'three';
import { Batch, custom, inkFill, inkLine, inkGlow, line, marks, SOLID } from '../ink';
import { join } from '../shapes';
import { caveOf, FRONT, INSIDE, isInside } from '../../../rules/cave';
import type { Garden } from '../../../rules/features/puzzle-board';
import { gardensOf } from '../../../rules/features/puzzle-places';
import { clamp } from '../../../rules/numbers';
import type { Game } from '../../game';
import { CRYSTAL, doorSlab, inside, outside } from './cave-shapes';
import { clods, flying } from './ancient';
import { LAMPLIGHT, type Lamp } from '../sky';
import type { FeatureView, Near, Scene } from './scene';

/** Screen height of a tile of depth and of a tile of height. */
const SIN = 0.6428, COS = 0.766;
/** The door, in milliseconds: when it begins to sink once the cave has come up, and how long that takes. */
const WAITS = 250, TAKES = 2200;
/** How it comes out of the ground where its puzzle sank, as in puzzle.ts, and how far down it begins. */
const COMES = { waits: 300, takes: 3300 }, DEEP = 3.7;
/** How long it takes to get dark around you when you come in. */
const DARKENS = 320;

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

function one(game: Game, at: Garden) {
  const group = new THREE.Group(), out = new THREE.Group(), within = new THREE.Group(), show = { value: 0 };
  const lamps: Lamp[] = [];
  const slab = new THREE.Group(), nudge = { x: 0, z: 0 };
  /** Whether there was none when you last looked, and since when it comes up, if you saw that. */
  let none = false, comes: number | null = null;
  const earth = clods().map(c => new Batch(c));
  let made = false, shut = false, opened: number | null = null;
  const make = () => {
    made = true;
    const here = new THREE.Matrix4(), one = (shapes: THREE.BufferGeometry[], bright = false) => { const b = new Batch(join(shapes), bright, line, true); b.place([here]); return b.group; };
    const plain = (shapes: THREE.BufferGeometry[], paints: THREE.Material[]) => { const s = join(shapes); return paints.map(p => { const m = new THREE.Mesh(s, p); m.frustumCulled = false; return m; }); };
    const o = outside(); out.add(one(o.solid), ...plain(o.glow, [inkGlow(marks(SOLID))]), ...plain(o.sign, [inkGlow(marks(SOLID))]));
    const door = doorSlab(); slab.add(one(door.solid), ...plain(door.glow, [inkGlow()])); out.add(slab);
    const i = inside(); within.add(...plain(i.ground, [inkFill(), inkLine()]), one(i.solid), ...plain(i.glow, [inkGlow()]), darkness(show));
    group.add(out, within, ...earth.map(e => e.group));
    group.position.set(at.x, 0, at.z); group.rotation.y = FRONT;
  };
  return {
    group, lamps, nudge,
    welcome() { shut = none = false; opened = comes = null; },
    frame(now: number, elapsed: number, near?: Near) {
      const there = caveOf(game.land.ofKind('spirit_cave'), at.id), open = there?.state.open === true, shows = there !== null && (near?.(at.x, at.z, 6) ?? true);
      lamps.length = 0; nudge.x = nudge.z = 0; group.visible = shows;
      if (there && !open) { shut = true; opened = null; } else if (shut) { shut = false; opened = now; }
      if (!there) { none = true; comes = null; } else if (none) { none = false; comes = now; }
      if (!shows) { show.value = 0; return; }
      if (!made) make();
      const isIn = game.me ? isInside(at, game.me.shown) : false, t = !open ? 0 : opened === null ? 1 : clamp((now - opened - WAITS) / TAKES);
      out.visible = !isIn; within.visible = isIn;
      show.value = isIn ? Math.min(1, show.value + elapsed / DARKENS) : 0;
      slab.visible = t < 1;
      // It starts slowly, and shakes a little all the way.
      const ms = comes === null ? Infinity : now - comes, up = clamp((ms - COMES.waits) / COMES.takes), rises = up > 0 && up < 1, shakes = rises ? 0.03 : t > 0 && t < 1 ? 0.018 : 0;
      // It pushes up slowly at first, and leans a little on the way.
      out.position.set(Math.sin(now / 23) * (rises ? 0.03 : 0), -DEEP * (1 - up * up * (3 - 2 * up)), 0); out.rotation.z = rises ? Math.sin(up * Math.PI) * 0.03 * Math.sin(now / 260) : 0;
      out.visible = !isIn && up > 0;
      earth.forEach((batch, k) => batch.place(comes === null ? [] : flying(70, k, ms, COMES, 0, -0.6, a => 1 / Math.hypot(Math.sin(a) / 3.3, Math.cos(a) / 2.8))));
      slab.position.set(Math.sin(now / 21) * shakes, -2.4 * t * t * (2 - t), 1.75);
      nudge.x = Math.sin(now / 21) * shakes; nudge.z = Math.sin(now / 17) * shakes;
      if (isIn) lamps.push({ x: at.x, y: CRYSTAL.y, z: at.z, wide: 6, color: LAMPLIGHT.mint });
      else if (t > 0) lamps.push({ x: at.x + 2.2 * Math.sin(FRONT), y: 1, z: at.z + 2.2 * Math.cos(FRONT), wide: 3 * t, color: LAMPLIGHT.mint });
    },
  };
}
function live(game: Game): Scene {
  const caves = gardensOf(game.land.map, true).filter(g => g.cave).map(g => one(game, g)), group = new THREE.Group(), lamps: Lamp[] = [], nudge = { x: 0, z: 0 };
  group.add(...caves.map(c => c.group));
  return {
    group, grounded: true, lamps, nudge,
    welcome() { for (const c of caves) c.welcome(); },
    frame(now, elapsed, near) {
      lamps.length = 0; nudge.x = nudge.z = 0;
      for (const c of caves) { c.frame(now, elapsed, near); lamps.push(...c.lamps); nudge.x += c.nudge.x; nudge.z += c.nudge.z; }
    },
  };
}
const nothing = { look: () => null, draw: () => ({}) };
export const cave = { shapes: { spirit_cave: nothing, cave_stone: nothing }, live } satisfies FeatureView;
