// The ground over something big that comes up: cracks run out from the middle, then the grass breaks open into loose earth. Once the thing is up, a ragged rim of that earth stays around it, so that it stands in the ground and not on it.
// It lies over the shadows, so whatever is still buried throws none that anyone sees. For the puzzles (rising.ts) and the cave after them (cave.ts).
import * as THREE from 'three';
import { custom, ON_GROUND } from '../ink';
import { groundAt } from '../mountain/ground';

const VERTEX = /* glsl */`out vec2 vP; out vec3 vAt; uniform float uOver; void main() { vP = position.xz; vec4 w = modelMatrix*vec4(position, 1.); vAt = w.xyz; vec4 seen = viewMatrix*w; gl_Position = projectionMatrix*seen; seen.z += uOver; gl_Position.z = (projectionMatrix*seen).z; }`;
const FRAGMENT = /* glsl */`in vec2 vP; in vec3 vAt; uniform float uReach, uCracks, uOpen;
const vec3 EARTH = vec3(.3, .155, .08), LIGHT = vec3(.4, .225, .12), LIP = vec3(.147, .063, .044), DARK = vec3(.03, .012, .026);
float n(vec2 p) { return mistNoise(p + 40.); }
/** How far it is to the nearest border between two clods, and a number of the clod's own. */
vec2 clod(vec2 p) { vec2 c = floor(p), f = fract(p); float a = 9., b = 9., own = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), h = fract(sin(vec2(dot(c + g, vec2(127.1, 311.7)), dot(c + g, vec2(269.5, 183.3))))*43758.5); float d = length(g + .15 + .7*h - f); if (d < a) { b = a; a = d; own = h.x; } else b = min(b, d); }
  return vec2(b - a, own); }
void main() {
  float l = length(vP), ragged = (n(vP*1.5 + 3.) - .5)*.55 + (n(vP*5.) - .5)*.28, px = fwidth(l)*1.2;
  // Loose earth, from the middle outward.
  float d = (uReach + .34)*uOpen - l + ragged*min(1., uOpen*3.), earth = uOpen > 0. ? smoothstep(-px, px, d) : 0.;
  vec2 big = clod(vP*.95 + ragged*.5), small = clod(vP*2.9 + 7.);
  // Before that, cracks along the clods that will come loose. They get wider until the earth does.
  float runs = smoothstep(0., .7, (uReach + .7)*uCracks - l + ragged*1.6), wide = .1*runs*uCracks, crack = step(.001, wide)*(1. - smoothstep(wide, wide + px*.95, big.x));
  float shown = max(earth, crack); if (shown < .01) discard;
  // Turned earth: broad darker and lighter patches, single crumbs on them, and what is left of the cracks, which fall in.
  float patchy = n(vP*1.1 + 21.)*.6 + n(vP*3.3 + 5.)*.4; vec3 c = mix(EARTH, LIGHT, smoothstep(.55, .57, patchy)*.55); c = mix(c, LIP, smoothstep(.4, .38, patchy)*.45);
  float crumb = step(.8, small.y)*smoothstep(.2, .2 + px*4., small.x); c = mix(c, LIP, step(.8, small.y)*smoothstep(.1, .1 + px*4., small.x)*.6); c = mix(c, LIGHT*1.12, crumb);
  c = mix(c, LIP*.8, (1. - smoothstep(.07, .1, big.x))*.7*(1. - smoothstep(.75, 1., uOpen)));
  // Its edge is a darker lip under the grass.
  c = mix(LIP, c, smoothstep(.05, .05 + px, d)); c = mix(DARK, c, earth);
  o = vec4(screen(inMist(inLight(c*mix(.72, 1.04, sunAt(vAt.xz)), lightOn(vAt)), mistOn(vAt))), shown);
}`;

export class BrokenGround {
  readonly mesh: THREE.Mesh; private readonly values: Record<'uReach' | 'uCracks' | 'uOpen' | 'uOver', { value: number }>;
  private lies = false;
  /** x, z: where it is in the land. within: whether it stands in the middle of a group that is there already. */
  constructor(private readonly x: number, private readonly z: number, private readonly reach: number, within = false) {
    this.values = { uReach: { value: reach }, uCracks: { value: 0 }, uOpen: { value: 0 }, uOver: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(reach + 1, 48).rotateX(-Math.PI / 2), custom(VERTEX, FRAGMENT, this.values, { ...ON_GROUND, depthTest: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, transparent: true }));
    if (!within) this.mesh.position.set(x, 0, z); this.mesh.renderOrder = 0.5; this.mesh.visible = false;
  }
  /** On the mountain the ground is uneven, and the earth follows it. */
  private lay(base: number) {
    this.lies = true; if (!base) return;
    // The blades painted there stand up a little, and this covers them too.
    this.values.uOver.value = 0.24;
    const wide = this.reach + 1, shape = new THREE.PlaneGeometry(wide * 2, wide * 2, 40, 40).rotateX(-Math.PI / 2), at = shape.getAttribute('position');
    for (let i = 0; i < at.count; i++) at.setY(i, groundAt(this.x + at.getX(i), this.z + at.getZ(i)) - base + 0.05);
    this.mesh.geometry.dispose(); this.mesh.geometry = shape; this.mesh.frustumCulled = false;
  }
  /** It is hidden by whatever stands higher than the ground, also by the round stone, which shadows fall on. cracks and open: how far each has come, from 0 to 1. base: how high the ground is in its middle. high: the same as seen from the group it is in. */
  show(cracks: number, open: number, base: number, high = base) {
    this.mesh.visible = cracks > 0 || open > 0; if (!this.mesh.visible) return;
    if (!this.lies) this.lay(base);
    this.values.uCracks.value = cracks; this.values.uOpen.value = open; this.mesh.position.y = high + 0.02;
  }
}
