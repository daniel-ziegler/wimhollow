// The soil that an oak's roots push up around its foot, and the grass on its slope. Each tree turns, stretches and colors it with its trunk.
import { discAt } from '../discs';
import { GATE, onMountain } from '../../../rules/mountain';
import { bigRootHigh, heapHigh } from '../areas/heaps';
import { roomHigh } from '../../../rules/wake-room';
import { marketOf } from '../../market-place';
import { heightAt, isUpThere } from '../mountain/ground';
import * as THREE from 'three';
import type { Scenery, WorldMap } from '../../../rules/map';
import { builtAt } from '../decks';
import { deckAt } from '../../../rules/decks';
import { perchHigh } from '../../../rules/waterfall';
import { stanceOf, TRUNK_LOOKS, wideAt } from './trunks';

const OUT = 0.6; // how far it reaches past the foot, more or less
const IN = 0.2; // and how far under the bark
const footAt = (look: number, a: number) => wideAt(look, 0.17, a);
const POINTS = 72;
const feet = Array.from({ length: TRUNK_LOOKS }, (_, look) => Array.from({ length: POINTS }, (_, i) => footAt(look, (i / POINTS) * Math.PI * 2)));

/** How far out the heap goes: a rounder shape than the roots, so that it doesn't look like a star. */
function reachAt(look: number, a: number) {
  let sum = 0, all = 0;
  feet[look]!.forEach((w, i) => { const n = Math.exp(4 * (Math.cos(a - (i / POINTS) * Math.PI * 2) - 1)); sum += w * n; all += n; });
  return Math.max(footAt(look, a) + 0.3, sum / all + OUT + 0.06 * Math.sin(a * 5 + look) + 0.05 * Math.sin(a * 8 + look * 2));
}
/** Highest just outside the bark, and lumpy, with the lumps gone where it runs out into the ground. off is how far from the bark, and wide how far it goes. */
function highAt(look: number, a: number, off: number, wide: number) {
  const r = footAt(look, a) + off, x = Math.cos(a) * r, z = Math.sin(a) * r, down = Math.min(1, Math.max(0, (off - 0.05) / (wide - 0.05))), slope = (1 - down) ** 2 * (1 + 0.9 * down), s = look * 1.7;
  const lumps = 0.042 * Math.sin(x * 9.1 + 1.3 + s) * Math.sin(z * 8.3 + 0.4 + s) + 0.02 * Math.sin(x * 17 + z * 6 + s) * Math.sin(z * 15 - x * 5 + 2), uneven = 0.035 * Math.cos(a * 3 + 2 + s) + 0.025 * Math.cos(a * 7 + 1 + s);
  return -0.012 + (0.28 + uneven + lumps * (1.5 + down)) * slope - 0.2 * Math.max(0, 0.05 - off);
}

/** aSoil says for the soil how close to the bark a point is, from 0 to 1. For grass it is 2 at the foot and 3 at the top, plus 2 for every row that lets more blades grow, and then how far around a point is. Soil has 0 there, or 1 around a giant trunk (areas/heaps.ts). */
export function growSoil(look: number) {
  const SIDES = 48, RINGS = 8, at: number[] = [], soil: number[] = [], index: number[] = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SIDES; j++) {
    const a = (j / SIDES) * Math.PI * 2, foot = footAt(look, a), wide = reachAt(look, a) - foot, off = -IN + ((IN + wide) * i) / RINGS, r = foot + off;
    at.push(Math.cos(a) * r, highAt(look, a, off, wide), Math.sin(a) * r); soil.push(1 - Math.max(0, off) / wide, 0);
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES), c = a + SIDES, d = b + SIDES; index.push(a, b, c, c, b, d); }
  ([[0.36, 0.2], [0.55, 0.27], [0.74, 0.31], [0.93, 0.31]] as const).forEach(([share, tall], row) => {
    const first = at.length / 3; let long = row * 23.7 + look * 5.3, before: [number, number] | null = null;
    for (let j = 0; j <= SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2, foot = footAt(look, a), wide = reachAt(look, a) - foot, off = wide * (share + 0.07 * Math.sin(a * 11 + row * 2)), r = foot + off, x = Math.cos(a) * r, z = Math.sin(a) * r, y = highAt(look, a, off, wide) - 0.02;
      if (before) long += Math.hypot(x - before[0], z - before[1]);
      before = [x, z]; at.push(x, y, z, x * 1.02, y + tall, z * 1.02); soil.push(2 + row * 2, long, 3 + row * 2, long);
      if (j) { const b = first + j * 2; index.push(b - 2, b - 1, b, b, b - 1, b + 1); }
    }
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('aSoil', new THREE.Float32BufferAttribute(soil, 2)); shape.setIndex(index); shape.computeVertexNormals();
  return shape;
}

/** No soil or root of a look reaches further than this from the middle of its tree. */
const furthest = feet.map((_, look) => Math.max(...Array.from({ length: 720 }, (_, i) => { const a = (i / 360) * Math.PI; return Math.max(reachAt(look, a), wideAt(look, 0, a)); })) + 0.05);
/** Whether any of a tree's soil or roots can be this close to a spot. */
const touches = (tree: Scenery, x: number, z: number, around: number) => { const { look, thick } = stanceOf(tree); return Math.hypot(x - tree.x, z - tree.z) - around < furthest[look]! * tree.size * thick; };

/** Every oak, by the tile it stands on. */
const oaks = new WeakMap<WorldMap, Map<number, Scenery[]>>();
function oaksNear(map: WorldMap, x: number, z: number): Scenery[] {
  let known = oaks.get(map);
  if (!known) {
    oaks.set(map, known = new Map());
    if (map.wild) for (const s of map.scenery) if (s.kind === 'oak') { const key = Math.floor(s.z) * map.size + Math.floor(s.x), here = known.get(key); if (here) here.push(s); else known.set(key, [s]); }
  }
  const found: Scenery[] = [], tx = Math.floor(x), tz = Math.floor(z);
  for (let b = tz - 3; b <= tz + 3; b++) for (let a = tx - 3; a <= tx + 3; a++) { const here = known.get(b * map.size + a); if (here) found.push(...here); }
  return found;
}
const heights = new WeakMap<WorldMap, Map<number, Map<number, number>>>();
const heapAt = (tree: Scenery, x: number, z: number) => {
  const { look, turn, thick, heap } = stanceOf(tree), dx = (x - tree.x) / tree.size / thick, dz = (z - tree.z) / tree.size / thick, a = Math.atan2(dz, dx) + turn, foot = footAt(look, a), wide = reachAt(look, a) - foot, off = Math.hypot(dx, dz) - foot;
  return off < wide ? Math.max(0, highAt(look, a, Math.max(0, off), wide)) * tree.size * heap : 0;
};
/** How high the soil is at a spot, for things that lie on it. */
export function soilAt(map: WorldMap, x: number, z: number) {
  let known = heights.get(map);
  if (!known) heights.set(map, known = new Map());
  let row = known.get(x);
  if (!row) known.set(x, row = new Map());
  const high = row.get(z) ?? Math.max(0, heapHigh(map, x, z), ...oaksNear(map, x, z).filter(s => touches(s, x, z, 0)).map(s => heapAt(s, x, z)));
  row.set(z, high);
  return high;
}

const STEP_UP = 0.3; // nobody stands higher on a root than this
/** How high a root is at a spot, or 0 beside them. */
function rootAt(tree: Scenery, x: number, z: number) {
  const { look, turn, thick } = stanceOf(tree), dx = (x - tree.x) / tree.size / thick, dz = (z - tree.z) / tree.size / thick, a = Math.atan2(dz, dx) + turn, far = Math.hypot(dx, dz);
  if (wideAt(look, 0, a) <= far) return 0;
  let low = 0, high = STEP_UP;
  for (let i = 0; i < 6; i++) { const y = (low + high) / 2; if (wideAt(look, y, a) > far) low = y; else high = y; }
  return low * tree.size;
}
const BIG_FOOT = 0.3; // the same on the roots of a giant trunk, which are higher
const FOOT = 0.14; // how far around their middle someone feels the ground, which evens out small lumps
const STEP_ON = 0.35; // so far beside a bridge someone begins to step up onto it
/** How high someone stands here, on the soil and roots around an oak. It is only for looks: for the rules all ground is flat. */
export function footingAt(map: WorldMap, x: number, z: number, story?: number) {
  const disc = discAt(x, z);
  if (disc > 0) return disc;
  if (map.wake) return roomHigh({ x, z });
  if (builtAt(x, z, story) > 0) return heightAt(x, z, story);
  if (map.mountain && (map.mountain === 'climb' ? isUpThere(x, z) : onMountain(x, z).v < GATE.v + 2) || map.market && marketOf(map.market).has(x, z)) return heightAt(x, z);
  const perch = perchHigh(map, x, z);
  if (perch > 0) return perch;
  const deck = deckAt(map.wild?.decks, x, z, STEP_ON);
  if (deck > 0) return deck;
  const heap = heapHigh(map, x, z);
  let root = 0;
  // Felt further around than an oak's, because these are higher: it goes up and down in a curve.
  for (const [dx, dz] of [[0, 0], [BIG_FOOT, 0], [-BIG_FOOT, 0], [0, BIG_FOOT], [0, -BIG_FOOT]] as const) root += bigRootHigh(map, x + dx, z + dz) / 5;
  if (heap > 0 || root > 0) return Math.max(heap, root);
  const near = oaksNear(map, x, z).filter(s => touches(s, x, z, FOOT));
  if (!near.length) return 0;
  let sum = 0;
  for (const [dx, dz] of [[0, 0], [FOOT, 0], [-FOOT, 0], [0, FOOT], [0, -FOOT]] as const) sum += Math.max(0, ...near.map(s => Math.max(heapAt(s, x + dx, z + dz), rootAt(s, x + dx, z + dz))));
  return sum / 5;
}

/** Soil is light where it faces the sun, crumbly, and torn at its edge, where grass takes over. Needs the paint's TURF, VIEW and light. */
export const SOIL_VERTEX = /* glsl */`
in vec2 aSoil; out vec2 vSoil, vGround, vSunAt, vAt; out vec3 vWay; out vec4 vLight; flat out float vTree;
void main() { vec4 w = instanceMatrix*vec4(position, 1.); vAt = w.xz; vSoil = aSoil; vWay = mat3(instanceMatrix)*normal; if (vWay.y < 0.) vWay = -vWay; vTree = hash(floor(instanceMatrix[3].xz*8.));
  // It is as sunny as the ground right there. The edge of a shadow that the trunk hides would show only here, as a dark step under it.
  vec2 out2 = w.xz - instanceMatrix[3].xz; vSunAt = w.xz + out2/max(length(out2), .01)*(aSoil.x > 1.5 ? 0. : aSoil.x*.15);
  vLight = vec4(lightOn(w.xyz), mistOn(w.xyz)); vGround = w.xz + normalize(uUp.xz)*w.y*uUp.y/length(uUp.xz); gl_Position = projectionMatrix*viewMatrix*w; }`;
export const SOIL_FRAGMENT = /* glsl */`
in vec2 vSoil, vGround, vSunAt, vAt; in vec3 vWay; in vec4 vLight; flat in float vTree; uniform vec3 uGround[9], uToSun; uniform sampler2D uBlades; uniform float uBladeStrength;
float tone(float d) { return smoothstep(-.075, .075, d); }
/** The ground behind this point on the screen, as it is painted there, more or less. */
vec3 floorAt(vec2 p, vec4 g, float stroke, bool dusk) { vec3 c = turf(p, stroke); if (dusk) c = mix(c, uGround[7], smoothstep(.5, .56, g.b + stroke*.14)*.75); c *= 1. + stroke*uBladeStrength;
  if (!dusk && g.b > .02) { vec4 dirt = earth(p, c, stroke, fromPatch(g.b)); c = mix(c, dirt.rgb, dirt.a); }
  c = mix(c, uGround[0], smoothstep(.44, .455, g.g + stroke*.1)); return mix(c, uGround[dusk ? 8 : 3], smoothstep(.2, .17, g.a*8. - 4. + stroke*.05)); }
void main() {
  vec2 p = vGround; vec4 g = ground(p); bool dusk = hollow(p) > .5; float a = fract(vTree*23.9), b = fract(vTree*57.1); vec3 c;
  if (vSoil.x > 1.5) {
    // Blades of grass, cut out of a row.
    if (g.b > .46 || g.g > .4 || g.a < .53) discard;
    float row = floor((vSoil.x - 2.)*.5 + .001), up = clamp(vSoil.x - 2. - row*2., 0., 1.), tint = 1.; bool cut = true;
    for (int i = 0; i < 2; i++) { float x = vSoil.y*(i == 0 ? 31. : 23.) + float(i)*7.3, own = hash(vec2(floor(x), 3. + float(i))), some = ns(vec2(vSoil.y*2.3 + float(i)*9. + a*50., 1.)) + row*.21 + (b - .5)*.3, tall = (.35 + .65*own)*smoothstep(.34, .6, some);
      if (up < tall && abs(fract(x) - .5 - (own - .5)*.9*up*up) < .42*pow(1. - up/tall, .7)) { cut = false; tint = own > .6 ? 1.06 : own < .25 ? .92 : 1.; } }
    if (cut) discard; c = turf(p, 0.)*tint;
  } else {
    vec2 q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)); float stroke = texture(uBlades, vec2(q.x, -q.y)/5.).r*2. - 1., clod = ns(p*7.) - .5, crumb = ns(p*19.) - .5;
    // Some trees show more bare soil than others.
    float near = vSoil.x, torn = near + stroke*.5*smoothstep(0., .3, near) + clod*.36*smoothstep(.05, .4, near) + crumb*.12 + (a - .6)*.24; if (torn < .4) discard;
    // Its shade is soft and gone at the rim. A hard dark side, as in the evening light, would make it a slab that lies on the grass.
    float light = dot(normalize(vWay), uToSun) + clod*.4 + crumb*.2; vec3 grass = floorAt(p, g, stroke, dusk);
    c = mix(uGround[dusk ? 7 : 2], dusk ? vec3(.12, .06, .14) : vec3(.2, .095, .045), .38 + .26*b)*mix(1., mix(.78, mix(.88, mix(1., 1.2, tone(light - .78)), tone(light - .56)), smoothstep(-.35, .35, light - .3)), smoothstep(.35, .75, near));
    c *= 1. - .24*smoothstep(.86, 1., near + clod*.12);
    // Around the giant trunks (1 in y) it always lies in their green shade, so it is warmer there, with more form to its heaps.
    float form = dot(normalize(vWay), uToSun) + crumb*.1; c *= mix(vec3(1.), vec3(1.34, .97, .98)*(.78 + .2*smoothstep(.35, .6, form) + .24*smoothstep(.72, .9, form)), vSoil.y);
    // Grass comes in little by little: first a green tint, then thin strokes of it, then all of it.
    c = mix(c, mix(grass, c, .45), smoothstep(.95, .5, near + clod*.2)*.8); c = mix(mix(grass, c, .5), c, smoothstep(.55, .58, torn)); c = mix(grass, c, smoothstep(.4, .42, torn));
  }
  // The small shadow right under everyone, as on the ground.
  o = shown(inMist(inLight(lit(c, sunny(vSunAt, ground(vSunAt).r)), vLight.rgb), vLight.a)); }`;
