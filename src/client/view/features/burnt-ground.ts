// Ground where a fireball came down. It is no drawing on top of the ground but the ground itself, burnt: it is only darkened, so grass, snow or stone still shows through, the grass is singed along the edge,
// and embers glow in cracks that belong to the place, so two of them side by side share theirs. The fire that comes down runs outward over it and only singes it. Then it eats deeper from a few spots, where the flames stand (`spots`), until all of it is burnt. Then the land comes back bit by bit: in patches from the edge inward, and the cracks close last.
import * as THREE from 'three';
import { ON_GROUND } from '../ink';

/** How long the land needs to come back once nothing burns there any more, in seconds, and less after a short fire. It hurts nobody then, and nothing glows. */
export const COOLS = 1.1;
/** How much further out than where it hurts the ground is singed, in tiles. */
const SINGED = 0.4;
/** How many spots it eats into the ground from: one where it came down and the others in a ring. */
const SPOTS = 7;
/** Where those are, seen from the middle. */
export function burnSpots(radius: number): { x: number; z: number }[] {
  const turn = Math.random() * 6.283;
  return Array.from({ length: SPOTS }, (_, i) => { const a = turn + i * 1.047 + (Math.random() - 0.5) * 0.5, far = i ? radius * (0.55 + Math.random() * 0.2) : 0; return { x: Math.sin(a) * far, z: Math.cos(a) * far }; });
}
/** How far the fire has run outward this long after it came down, in tiles. */
export const frontOf = (age: number, radius: number) => { const t = Math.min(1, age / 0.2); return radius * (0.35 + 0.95 * t * (2 - t)); };
/** Its colors are those of the screen, because light is added to them. */
const FRAGMENT = /* glsl */`precision highp float; varying vec2 vP, vAt; uniform float uR, uAge, uHot, uHeal, uFront, uEaten; uniform vec2 uSpots[${SPOTS}];
float h1(vec2 p) { p = fract(p*vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.13); }
vec2 h2(vec2 p) { return vec2(h1(p), h1(p + 57.3)); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }
void main() {
  float l = length(vP), px = max(fwidth(vP.x), fwidth(vP.y));
  if (l > uR + ${SINGED.toFixed(2)}) discard;
  float broad = ns(vAt*1.3), mid = ns(vAt*3.1 + 7.), fine = ns(vAt*7.3 + 11.), tiny = ns(vAt*17. + 5.);
  // It was blown outward, so soot and burnt blades of grass lie in streaks away from the middle.
  vec2 way = vP/max(l, .01); float streak = ns(way*uR*6.5 + l*.9 + 30.);
  // Its edge only ever bites into the circle: in bays, and in small teeth.
  float d = l - uR + uR*(.08*broad + .03*mid) + .1*streak*streak + .08*fine*fine + .05*tiny;
  // Nothing is burnt yet where the fire hasn't been.
  float reach = l + .3*mid + .2*fine - uFront; d = max(d, reach);
  // How deep it is burnt here: it begins around each spot and spreads until they meet.
  float off = 9.; for (int i = 0; i < ${SPOTS}; i++) off = min(off, length(vP - uSpots[i])); float deep = uEaten*1.5 - off/uR*.9 - .45*(.5*mid + .5*fine);
  float seared = smoothstep(-px, px*1.5, deep + .2), eaten = smoothstep(-px, px*1.5, deep);
  float burnt = 1. - smoothstep(-px, px*1.5, d);
  // Around it the ground is singed in two flat steps, each with tongues of its own.
  float out1 = l - uR - ${SINGED.toFixed(2)}*(.1 + .85*streak*streak)*(.3 + .7*min(1., uEaten*1.3)) + .12*fine, out2 = out1 + .1 + .16*mid;
  float singed = (.55*(1. - smoothstep(-px, px, out1)) + .45*(1. - smoothstep(-px, px, out2)))*(1. - smoothstep(-px, px, reach - .25));
  // Cracks: a few of the borders between plates of earth, each wide in one place and running out in another.
  vec2 g = (vAt + .5*vec2(ns(vAt*1.9), ns(vAt*1.9 + 40.)) + .13*vec2(fine, tiny))*1.25, cell = floor(g), f = fract(g), to = vec2(0.); float near = 9., border = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), r = o + h2(cell + o) - f; float e = dot(r, r); if (e < near) { near = e; to = r; } }
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), r = o + h2(cell + o) - f; if (dot(r - to, r - to) > .001) border = min(border, dot(.5*(r + to), normalize(r - to))); }
  float inner = 1. - l/uR, open = ns(vAt*1.6 + 20.) + .4*inner - .42, wide = .085*clamp(open, 0., .8), px2 = px*1.25;
  float crack = smoothstep(.0, .12, open)*(1. - smoothstep(wide*.6, wide + px2, border))*eaten;
  // The heat wanders through it, is strongest in the middle, and goes out bit by bit.
  float pulse = ns(vAt*1.4 + vec2(uAge*.6, -uAge*.45)), heat = uHot*(.5 + .55*smoothstep(0., .5, inner) + .5*(pulse - .5)), lit = smoothstep(.2, .4, heat);
  // Small embers lie in heaps between them.
  float heap = smoothstep(.64, .84, mid + .25*(pulse - .5))*uHot, ember = smoothstep(.68, .74, tiny + .1*fine)*heap*seared;
  float halo = max(exp(-max(0., border - wide*.5)*7.)*smoothstep(.0, .3, open)*lit*heat, heap*.45);
  // The line that eats along the edge: thin, uneven, and going out in places.
  float glows = uHot*smoothstep(.25, .6, ns(vAt*2.6 + vec2(uAge*.35, uAge*.5)) + .25*uHot), rim = (1. - smoothstep(.02, .035 + px, abs(d + .035)))*glows*smoothstep(.25, .8, uAge);
  // Two clean tones of black earth, and ash in a few places.
  vec3 ink = mix(vec3(.24, .155, .12), vec3(.17, .11, .10), smoothstep(.48, .52, broad*.6 + fine*.4)); float ash = smoothstep(.60, .64, mid*.6 + tiny*.4)*(1. - heap);
  ink = mix(ink, vec3(.36, .31, .30), ash*.55);
  float a = burnt*(.76 - .12*ash - .22*smoothstep(-.35, 0., d)*fine)*(.42 + .24*seared + .34*eaten); ink = mix(ink, vec3(.05, .025, .03), crack); a = max(a, burnt*crack*.8);
  vec3 c = mix(vec3(.23, .15, .06)*singed*.38, ink*a, burnt); a = mix(singed*.38, a, burnt);
  // Light is added on top of the ground, which is only darkened, so its own colors stay in it.
  c += burnt*seared*halo*vec3(.62, .13, .02)*.5;
  float core = max(crack*lit, ember)*burnt, hottest = heat - border*2.2;
  vec3 fire = mix(vec3(.86, .2, .06), vec3(1., .45, .1), smoothstep(.34, .38, heat)); fire = mix(fire, vec3(1., .72, .28), smoothstep(.74, .79, max(hottest, ember*heap)));
  c = mix(c, fire, core); a = max(a, core);
  c = mix(c, mix(vec3(.93, .3, .08), vec3(1., .66, .24), smoothstep(.6, .75, glows)), rim); a = max(a, rim);
  // The land comes back in patches with clean edges, each first singed and then as it was. What lies further in and along the cracks stays longest.
  float stays = .2 + .75*inner + .35*(.4*broad + .6*mid) + .25*fine + .12*(1. - smoothstep(0., .22, border)) - uHeal*1.45, soft = px*1.5;
  gl_FragColor = vec4(c, a)*(uHeal > 0. ? .4*smoothstep(-soft, soft, stays) + .6*smoothstep(-soft, soft, stays - .13) : 1.);
}`;
const SHAPE = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
export type BurntGround = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

/** radius: where it hurts, in tiles. Whoever takes it away disposes of its material. */
export function burntGround(x: number, z: number, radius: number, spots: readonly { x: number; z: number }[]): BurntGround {
  const paint = new THREE.ShaderMaterial({
    transparent: true, ...ON_GROUND, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fragmentShader: FRAGMENT,
    vertexShader: `varying vec2 vP, vAt; uniform float uR; void main() { vP = position.xz*(uR + ${(SINGED + 0.05).toFixed(2)}); vec4 at = modelMatrix*vec4(vP.x, 0., vP.y, 1.); vAt = at.xz; gl_Position = projectionMatrix*viewMatrix*at; }`,
    uniforms: { uR: { value: radius }, uAge: { value: 0 }, uHot: { value: 1 }, uHeal: { value: 0 }, uFront: { value: 0 }, uEaten: { value: 0 }, uSpots: { value: spots.map(s => new THREE.Vector2(s.x, s.z)) } },
  });
  const mesh: BurntGround = new THREE.Mesh(SHAPE, paint);
  mesh.position.set(x, 0.05, z); mesh.renderOrder = -4; mesh.frustumCulled = false;
  return mesh;
}
/** age: since it came down, and lasts: how long it burns, in seconds. Returns false once nothing is left of it. */
export function coolDown({ material: { uniforms: u } }: BurntGround, age: number, lasts: number): boolean {
  const burns = Math.min(1, lasts * 0.35), heals = Math.min(COOLS, lasts * 0.75);
  u.uAge!.value = age; u.uFront!.value = age < 0.12 ? 0 : frontOf(age - 0.12, u.uR!.value as number) + 0.25;
  // It goes on all the time, and is done shortly before the fire goes out.
  u.uEaten!.value = Math.min(1, 0.08 + 0.92 * (age / (lasts * 0.85)));
  // Until it stops hurting the edge still glows, and right after that nothing does.
  u.uHot!.value = age < lasts ? 0.55 + 0.45 * Math.min(1, (lasts - age) / burns) : Math.max(0, 0.55 * (1 - (age - lasts) / 0.25));
  u.uHeal!.value = Math.min(1, Math.max(0, (age - lasts) / heals));
  return age < lasts + heals;
}
