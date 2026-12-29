// The small cave that a solved puzzle opens. From outside it is a mound with a door. Once you are inside, the mound goes from your picture and everything around the room is dark.
import * as THREE from 'three';
import { Batch, custom, inkFill, inkLine, inkGlow, marks, SOLID } from '../ink';
import { join } from '../shapes';
import { INSIDE } from '../../../rules/cave';
import { CRYSTAL, doorSlab, inside, outside } from './cave-shapes';
import { LAMPLIGHT, type Lamp } from '../sky';
import type { FeatureView, Scene } from './scene';

/** The way from the cave to the camera. */
const FRONT = 0.733;
/** Screen height of a tile of depth and of a tile of height. */
const SIN = 0.6428, COS = 0.766;
const TRY = new URLSearchParams(location.search).get('cave');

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

function live(): Scene {
  const group = new THREE.Group(), out = new THREE.Group(), within = new THREE.Group(), show = { value: 0 };
  const lamps: Lamp[] = [];
  let made = false;
  const make = () => {
    made = true;
    const here = new THREE.Matrix4(), one = (shapes: THREE.BufferGeometry[], bright = false) => { const b = new Batch(join(shapes), bright); b.place([here]); return b.group; };
    const plain = (shapes: THREE.BufferGeometry[], paints: THREE.Material[]) => { const s = join(shapes); return paints.map(p => { const m = new THREE.Mesh(s, p); m.frustumCulled = false; return m; }); };
    const o = outside(); out.add(one(o.solid), ...plain(o.glow, [inkGlow(marks(SOLID))]), ...plain(o.sign, [inkGlow(marks(SOLID))]));
    const door = doorSlab(); if (TRY === 'shut') { const d = new THREE.Group(); d.add(one(door.solid), ...plain(door.glow, [inkGlow()])); d.position.set(0, 0, 1.75); out.add(d); }
    const i = inside(); within.add(...plain(i.ground, [inkFill(), inkLine()]), one(i.solid), ...plain(i.glow, [inkGlow()]), darkness(show));
    group.add(out, within);
    group.position.set(234.5, 0, 190.7); group.rotation.y = FRONT;
  };
  return {
    group, grounded: true, lamps,
    frame() {
      if (!TRY) return;
      if (!made) make();
      const isIn = TRY === 'in';
      out.visible = !isIn; within.visible = isIn; show.value = 1;
      lamps.splice(0, Infinity, { x: group.position.x + CRYSTAL.x, y: 1.4, z: group.position.z, wide: isIn ? 6 : 3, color: LAMPLIGHT.mint });
    },
  };
}
export const cave = { shapes: {}, live } satisfies FeatureView;
