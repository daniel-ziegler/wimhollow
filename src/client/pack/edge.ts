// What an element does to the blade itself, and what the blade leaves in the air. Each element has a trail of its own kind: a tongue of fire, a jagged bolt,
// a row of ice, thin streams of wind, three dark claws, a crown of rays, or something that grows.
import * as THREE from 'three';
import { onBlade, tipOf } from '../view/people';
import type { Blade, Pose } from '../game';
import { cutOf, cutting, poseOf } from '../view/features/combat';
import { WEAPONS, type WeaponName } from '../../rules/features/combat';
import { linear, NOISE } from './field';
import { aside } from './fx';
import { LOOK, type Element } from './look';
import { TOKEN } from './skins';
import { clamp } from '../../rules/numbers';

type Stance = Parameters<typeof cutting>[3];
interface Spot { x: number; z: number }
/** How long the Thistle Sword's blade is from the hand, and how much further than it and the arm its cuts reach. */
const BLADE = tipOf('thorn_sword'), GROWN = WEAPONS.thorn_sword.reach / (BLADE + 0.3);
/** For each element: how long its trail is and how long it takes to go, in milliseconds, how much the blade itself shines, and which color it shines in. */
const EDGE: Record<Element, { tail: number; fade: number; glow: number; light: 'deep' | 'middle' | 'bright' | 'core' }> = {
  fire: { tail: 210, fade: 230, glow: 0.6, light: 'bright' }, lightning: { tail: 170, fade: 130, glow: 0.6, light: 'core' }, frost: { tail: 240, fade: 300, glow: 0.75, light: 'bright' },
  wind: { tail: 230, fade: 220, glow: 0.3, light: 'bright' }, shadow: { tail: 250, fade: 280, glow: 0.8, light: 'deep' }, radiance: { tail: 190, fade: 240, glow: 0.8, light: 'bright' }, life: { tail: 240, fade: 280, glow: 0.22, light: 'bright' },
};
const ORDER: Record<Element, number> = { fire: 0, lightning: 1, frost: 2, wind: 3, shadow: 4, radiance: 5, life: 6 };

const HEAD = /* glsl */`precision highp float; out vec4 o; ${NOISE}
uniform float uTime, uLeft, uWide, uRough, uGrain, uCore, uSolid, uStep; uniform vec3 uColors[4];
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
#if KIND >= 40
${TOKEN}
#endif
/** The better of two things that lie over each other: x says how far inside, y how bright. */
vec2 over(vec2 a, vec2 b) { return b.x > 0. ? b : a; }
float jag(float u, float row) { return (nl(vec2(u, row)) - .5)*.72 + (nl(vec2(u*2.7, row + 31.)) - .5)*.28; }
float kite(vec2 p, float w, float h) { float m = h*.4; return min(w*(p.y < m ? mix(.55, 1., p.y/m) : (h - p.y)/(h - m)) - abs(p.x), p.y); }
float star(vec2 p, float r) { p = abs(p)/r; return 1. - pow(p.x, .5) - pow(p.y, .5); }
vec2 leaf(vec2 p) { p.y -= .12*sin(p.x*2.); float d = .4*(1. - p.x*p.x) - abs(p.y); return vec2(d, abs(p.y) < .05 ? .1 : p.y > 0. ? .75 : .4); }
void paint(float x) { x = clamp(x, 0., 1.); vec3 c = x < .3 ? uColors[0] : x < .56 ? uColors[1] : x < 1. - .16*uCore ? uColors[2] : uColors[3]; o = vec4(screen(c), uSolid); }
`;
const TRAIL_VERTEX = /* glsl */`in vec2 aWay; out vec2 vAt; void main() { vAt = aWay; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`;
/** x runs along the way of the tip in tiles, y from the tip toward the hand. */
const TRAIL = /* glsl */`in vec2 vAt; uniform float uFrom, uTo;
void main() {
  float s = vAt.x, y = vAt.y, u = clamp((s - uFrom)/max(.01, uTo - uFrom), 0., 1.), W = uWide, T = uTime, end = min(1., (1. - u)*14.); vec2 r = vec2(-1., 0.);
#if ELEMENT == 0
  // One body of fire, whose outer side licks up into tongues that lean back.
  float lick = pow(ns(vec2(s*3.4 + y*2.6 + T*3.2, 4.)), 1.4), outer = -.06 - .4*lick*(1. - .55*u)*(.5 + .5*uRough), inner = W*.62*pow(u, .6)*(.6 + .7*ns(vec2(s*2.4 + T*2., 9.)));
  float h = min(y - outer, (inner - y)*.8)/(.3*W), n = ns(vec2(s*4.2 + T*4., y*3.6 + 3.)); h = h*.95 + (n - .5)*.5*uRough + (u - .55)*.35 - (1. - uLeft)*1.1; h *= end; r = vec2(h - .06, h);
#elif ELEMENT == 1
  // A bolt that jumps along the edge, a thinner one that crosses it, and a few sparks that jump off.
  for (int k = 0; k < 2; k++) { float K = float(k), c = (k == 0 ? .03 : .3*W) + jag(s*4.6 + uStep*7.3, K*9. + uStep)*(k == 0 ? .3 : .62)*uRough, half_ = (k == 0 ? .062 : .036)*(.35 + .65*u)*uLeft*end, d = half_ - abs(y - c)*.8; r = over(r, vec2(d, d > half_*.42 ? 1. : .1)); }
  float i = floor(s/.55), f = s - (i + .5)*.55; if (h1(vec2(i, uStep + 3.)) > .5) { float far = clamp(-y/.4, 0., 1.), d = .026*(1. - far)*uLeft - abs(f + y*.7 + jag(y*9., i + uStep)*.16)*.8; if (y < .03 && y > -.4) r = over(r, vec2(d, d > .009 ? 1. : .1)); }
#elif ELEMENT == 2
  // Ice stands out of the way of the blade, one splinter after the other, and breaks off from the oldest.
  float D = .19/uGrain; for (int k = -1; k <= 1; k++) { float i = floor(s/D) + float(k), a = h1(vec2(i, 3.)), b = h1(vec2(i, 8.)), at = (i + .5)*D, age = (uTo - at)*2.6, own = clamp(age + .25, 0., 1.)*clamp((at - uFrom)*5., 0., 1.)*clamp(uLeft*1.7 - .7*b, 0., 1.); if (at > uTo || own < .05) continue;
    float tall = (.38 + .5*a)*own*sqrt(W), w = D*(.55 + .25*b)*own; vec2 p = rot((b - .5)*.7 + .3)*vec2(s - at, .24 - y); float d = kite(p, w, tall); vec2 v = vec2(d, p.x > w*.18 ? .2 : p.x > -w*.45 ? .75 : 1.); if (d > 0. && (r.x < 0. || a > .5)) r = v; }
  vec2 g = vec2(s, y)*7.; vec3 c = cell(g); float snow = (.1 + .16*c.z)*uLeft*u - length(c.xy - g)*.62; if (r.x < 0. && y > .14 && y < .75*W && c.z > .45) r = vec2(snow, .8);
#elif ELEMENT == 3
  // Thin streams side by side, each with a length of its own, and a few leaves that they carry.
  for (int k = 0; k < 5; k++) { float K = float(k), a = h1(vec2(K, 5.)), from = .5*a, t = clamp((u - from)/(1. - from), 0., 1.), c = -.1 + .19*K*W + .05*sin(s*3.4 + K*2.1 - T*4.)*(1. - u), half_ = (k == 1 ? .05 : .026 + .014*a)*sqrt(t)*min(1., (1. - u)*5. + .15)*uLeft, d = u > from ? half_ - abs(y - c) : -1.; r = over(r, vec2(d, k == 1 ? 1. : k == 4 ? .4 : .7)); }
  for (int k = 0; k < 3; k++) { float K = float(k); vec2 p = vec2(s - mix(uFrom, uTo, .3 + .24*K), y - (.02 + .24*K*W)); vec2 v = leaf(rot(K*1.7 + T*5.)*p/.115); r = over(r, vec2(v.x*uLeft - (1. - uLeft)*.2, v.y*.5)); }
#elif ELEMENT == 4
  // Three dark claws that lag behind the blade and come apart into wisps.
  for (int k = 0; k < 3; k++) { float K = float(k), t = clamp((u - .1*K)/(1. - .1*K), 0., 1.), c = (.0 + .3*K)*W + .13*(1. - t)*sin(s*3.2 + K*2. - T*2.4) + .1*(1. - t), n = ns(vec2(s*4.4 + T*2.6, y*5. + K*7.)), half_ = .15*W*(1. - .16*K)*pow(t, .7)*min(1., (1. - u)*4. + .1), d = half_ - abs(y - c) - (n - .3)*.2*uRough*(1. - .75*t) - (1. - uLeft)*.17; r = over(r, vec2(d, .12 + d/(.15*W)*1.05)); }
#elif ELEMENT == 5
  // A clean arc of light with a second one inside it, rays that point outward, and a few glints.
  float half_ = .15*sqrt(W)*pow(u, .9)*uLeft*min(1., (1. - u)*7.), d = half_ - abs(y - .07); r = vec2(d, d > half_*.35 ? 1. : .6);
  float thin = .02*uLeft*smoothstep(0., .3, u) - abs(y - .36*W); r = over(r, vec2(thin, .7));
  float D = .2/uGrain, i = floor(s/D), f = s - (i + .5)*D, tall = (mod(i, 2.) < 1. ? .42 : .2)*u*uLeft, up = -y + .02; if (up > 0. && up < tall) r = over(r, vec2(D*.27*(1. - up/tall) - abs(f), .72));
  float j = floor(s/.6), a = h1(vec2(j, 6.)); vec2 p = vec2(s - (j + .5)*.6, y - (.5 + .22*a)*W); float g = star(p, .17*uLeft*(.6 + .4*sin(T*6. + a*9.)) + .001); r = over(r, vec2(g, 1.));
#else
  float live = uLeft*smoothstep(0., .25, u)*min(1., (1. - u)*8. + .25);
#if KIND == 24
  // Two strands of light, wound around each other.
  for (int k = 0; k < 2; k++) { float turn = s*5.6 - T*2. + float(k)*3.1416, c = .2*W - .19*W*sin(turn), half_ = (.052 + .02*cos(turn))*live, d = half_ - abs(y - c)*.72; if (d > 0. && (r.x < 0. || cos(turn) > 0.)) r = vec2(d, d > half_*.45 ? 1. : .2); }
#elif KIND == 46
  // Fireflies that drift along on both sides, each with a short tail.
  for (int k = -1; k <= 1; k++) { float i = floor(s/.26) + float(k), a = h1(vec2(i, 5.)), side = mod(i, 2.) < 1. ? -1. : 1., at = (i + .3 + .4*a)*.26; if (at > uTo || at < uFrom) continue; vec2 p = vec2(s - at, y - W*(.2 + side*(.33 + .14*a)) - .04*sin(T*4. + a*9.)); float big = (.075 + .05*a)*live + .001, tail = .02*live*(1. + p.x/.2) - abs(p.y); if (p.x < 0. && p.x > -.2) r = over(r, vec2(tail, .65)); r = over(r, token(p/big)); }
#elif KIND == 42
  // A wave: foam on its outer side, clear water behind it, and drops that it throws.
  float crest = -.08 - .1*sin(s*6.5 - T*5.) - .05*sin(s*13. + T*4.), low = .5*W*pow(u, .7)*uLeft, d = min(y - crest, low - y)*step(.02, live), hole = length(fract(vec2(s*2.2 + T*.6, y*3.4)) - .5) - .2*(1.5 - u); d = y > .16 ? min(d, hole*.3) : d; r = vec2(d, y - crest < .07 ? 1. : y - crest < .18 ? .7 : .42);
  float j = floor(s/.3), a = h1(vec2(j, 4.)); vec2 v = token(vec2(s - (j + .5)*.3, -(y + .28 + .12*a))/(.09*live + .001)); r = over(r, v);
#else
  float thin = (KIND == 41 ? .05 : KIND == 43 ? .012 : KIND == 40 ? 0. : .018)*live - abs(y - .16*W - (KIND == 41 ? .07*sin(s*5.) : 0.)); if (thin > 0.) r = vec2(thin, KIND == 41 ? (thin < .016 ? .1 : .4) : .5);
  float D = KIND == 41 ? .24 : KIND == 43 || KIND == 45 ? .3 : .21; for (int row = 0; row < 2; row++) for (int k = -1; k <= 1; k++) { float R = float(row), i = floor(s/D + R*.5) + float(k), a = h1(vec2(i, R + 2.)), at = (i + .5 - R*.5)*D; if (at > uTo || at < uFrom) continue;
    float big = (KIND == 43 ? .055 + .05*a : .12 + .05*a)*live*(KIND == 41 ? 1.15 : 1.), side = R*2. - 1.; if (big < .01) continue; float turn = KIND == 45 ? 3.1416 + (a - .5)*.6 : KIND == 41 ? side*.9 : KIND == 43 ? 0. : (a - .5)*1.6 + T*(a - .5)*5.;
    vec2 v = token(rot(turn)*vec2(s - at, y - W*(.16 + side*(KIND == 41 ? .13 : .1 + .16*a)))/big); r = over(r, v); }
#endif
#endif
  if (r.x <= 0.) discard; paint(r.y);
}`;
const COAT_VERTEX = /* glsl */`uniform vec3 uHand, uTip, uSide; uniform float uNear; out vec2 vAt; void main() { vAt = vec2(position.x*.9, uv.y*1.75 - .1); vec4 v = viewMatrix*vec4(uHand + (uTip - uHand)*vAt.y/${BLADE.toFixed(2)} + uSide*vAt.x, 1.); v.z += uNear; gl_Position = projectionMatrix*v; }`;
/** x runs across the blade and y along it, in tiles. The blade goes from about .2 to ${BLADE}. FRONT is what lies over it, and the rest burns behind it. */
const COAT = /* glsl */`in vec2 vAt;
void main() {
  float A = uLeft, x = vAt.x, y = vAt.y, T = uTime, L = ${BLADE.toFixed(2)}, in1 = clamp((y - .16)/.12, 0., 1.), W = .75 + .25*uWide; vec2 r = vec2(-1., 0.);
#if ELEMENT == 0 || ELEMENT == 4
#if !FRONT
  // Flames stream along the blade and off its tip.
  float dark = ELEMENT == 4 ? 1. : 0., t = clamp((y - .16)/(L + .3), 0., 1.), sway = (ns(vec2(y*2.6 - T*3.4, 2.)) - .5)*.26*t, n = ns(vec2(x*7., y*3.4 - T*(ELEMENT == 4 ? 3. : 5.))), half_ = (.13 + .07*sin(t*3.14))*W*(.35 + .65*A)*(1. - pow(t, 3.5))*in1;
  float h = (half_ + (n - .42)*(.16 + .1*dark)*uRough*(.4 + t)*(1. - pow(t, 4.))*(.4 + .6*A) - .06*smoothstep(.8, 1., t) - abs(x - sway))/(.15*W); r = vec2(h, .12 + h*.62);
#endif
#elif ELEMENT == 1 && FRONT
  // Now and then a small spark jumps along a part of the blade. At rest that is rare.
  for (int k = 0; k < 2; k++) { float K = float(k), a = h1(vec2(uStep + K*31., 4.)), b = h1(vec2(uStep, 9. + K)); if (b > mix(.1, .75 - .35*K, A)) continue; float from = .3 + .55*a, t = (y - from)/.3; if (t < 0. || t > 1.) continue;
    float half_ = .02*min(1., min(t, 1. - t)*5.), d = half_ - abs(x - (jag(y*9. + uStep*5.1, uStep + K*13.)*.3 + (a - .5)*.1))*.8; r = over(r, vec2(d, d > .008 ? 1. : .1)); }
#elif ELEMENT == 2 && FRONT
  // Splinters of ice along both edges, that point to the tip.
  for (int k = 0; k < 7; k++) { float K = float(k), side = mod(K, 2.) < 1. ? 1. : -1., a = h1(vec2(K, 7.)), at = .3 + .115*K, w = (.05 + .012*a)*(.4 + .6*A); vec2 p = vec2(x*side - .035, y - at); p = rot(-.62)*p; float d = kite(vec2(p.x, p.y + .03), w, (.24 + .1*a)*(.4 + .6*A)); r = over(r, vec2(d, p.x > w*.15 ? .2 : p.x > -w*.4 ? .75 : 1.)); }
  float d = kite(vec2(x, y - L + .2), .085*(.4 + .6*A), .42*(.6 + .4*A)); r = over(r, vec2(d, x > .02 ? .25 : x > -.04 ? .75 : 1.));
#elif ELEMENT == 3
  // Two streams that wind around the blade.
  for (int k = 0; k < 2; k++) { float turn = y*7.5 - T*7. + float(k)*3.1416, c = (.17 + .05*y)*sin(turn), near = cos(turn), d = .024*(.4 + .6*A)*in1*smoothstep(L + .3, L - .2, y) - abs(x - c)*.6; if ((near > 0.) == (FRONT == 1)) r = over(r, vec2(d, k == 0 ? 1. : .65)); }
#elif ELEMENT == 5
#if FRONT
  float g = star(vec2(x, y - mix(.4, 1.05, fract(T*.45))), .19*sin(fract(T*.45)*3.1416) *(.4 + .6*A) + .001); r = vec2(g, 1.);
#else
  // A clear edge of light, and short rays along it.
  float half_ = (.09 + .06*A)*in1*(y > L - .22 ? max(0., 1. - (y - L + .22)/.38) : 1.), d = half_ - abs(x); r = vec2(d, d > .035 ? 1. : .55);
  float i = floor(y/.17), f = y - (i + .5)*.17, far = abs(x) - .17, tall = (.12 + .05*sin(T*3. + i*2.))*W*A; if (far > 0. && far < tall && y > .3 && y < L) r = over(r, vec2(.034*(1. - far/tall) - abs(f - far*.5), .7));
#endif
#elif ELEMENT == 6
  // Something that grows winds around the blade.
  float turn = y*8.2 + (KIND == 41 || KIND == 40 ? 0. : -T*2.2), c = .125*sin(turn), near = cos(turn), show = (.45 + .55*A)*in1*smoothstep(L + .12, L - .1, y), wide = KIND == 41 ? .042 : KIND == 24 ? .034 : KIND == 42 ? .036 : KIND == 43 || KIND == 46 ? .01 : .018, d = wide*show - abs(x - c)*.68; if ((near > 0.) == (FRONT == 1)) r = vec2(d, d > wide*.5 ? (KIND == 41 ? .45 : 1.) : .15);
#if FRONT && KIND >= 40
  for (int k = 0; k < 6; k++) { float K = float(k), a = h1(vec2(K, 3.)), side = mod(K, 2.) < 1. ? 1. : -1., big = ((KIND == 43 || KIND == 46) ? .05 + .025*a : KIND == 42 ? .07 : .105 + .025*a); vec2 at = vec2(side*((KIND == 43 || KIND == 46) ? .14 + .06*sin(T*2. + K) : .13), .36 + .14*K + ((KIND == 43 || KIND == 46) || KIND == 42 ? .05*sin(T*2.6 + K*2.) : 0.)); vec2 p = vec2(x, y) - at; p = rot(KIND == 45 ? side*.5 : KIND == 42 || (KIND == 43 || KIND == 46) ? 0. : side > 0. ? -.75 : -2.4)*p; big *= k < 2 ? .7 + .3*A : A; if (big < .01) continue; vec2 v = token(p/big); r = over(r, v); }
#endif
#endif
  if (r.x <= 0.) discard; paint(r.y);
}`;
const names = ['uTime', 'uLeft', 'uWide', 'uRough', 'uGrain', 'uCore', 'uSolid', 'uStep', 'uFrom', 'uTo', 'uNear'] as const;
function paints(e: Element, vertexShader: string, fragment: string, front = 0) {
  const kind = LOOK[e].kind === 47 ? 43 : LOOK[e].kind; // A moonbeam's sword has the fireflies' edge.
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, defines: { ELEMENT: ORDER[e], KIND: e === 'life' ? kind : 0, FRONT: front }, vertexShader, fragmentShader: HEAD + fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...Object.fromEntries(names.map(n => [n, { value: 0 }])), uColors: { value: [0, 0, 0, 0].map(() => new THREE.Vector3()) }, uHand: { value: new THREE.Vector3() }, uTip: { value: new THREE.Vector3() }, uSide: { value: new THREE.Vector3() } },
  });
}
/** The sliders, and the clock. Lightning jumps a few times a second, and the rest flows. */
function tune({ uniforms: u }: THREE.ShaderMaterial, e: Element, ms: number, left = 1) {
  const l = LOOK[e]; u.uTime!.value = ms / 1000 * l.speed * (0.6 + 0.4 * Math.min(1, l.flicker)); u.uLeft!.value = left; u.uWide!.value = Math.max(0.6, Math.min(1.5, Math.sqrt(l.thick) * (0.6 + 0.4 * l.size))); u.uRough!.value = l.rough; u.uGrain!.value = l.grain; u.uCore!.value = l.coreSize; u.uSolid!.value = l.opacity;
  u.uStep!.value = Math.floor(ms / 85) % 97; u.uColors!.value = [l.deep, l.middle, l.bright, l.core].map(linear);
}
/** One material for each look, made when it is first needed. */
class Paints {
  private readonly all = new Map<string, THREE.ShaderMaterial>();
  constructor(private readonly vertex: string, private readonly fragment: string, private readonly front = 0) {}
  of(e: Element) { const key = `${e} ${e === 'life' ? LOOK[e].kind : 0}`; let m = this.all.get(key); if (!m) this.all.set(key, m = aside(() => paints(e, this.vertex, this.fragment, this.front))); return m; }
}

/** One of each, to make them ready before anybody swings. */
export function edges(): THREE.Object3D[] {
  const square = new THREE.PlaneGeometry(1, 1), strip = new THREE.PlaneGeometry(1, 1); strip.setAttribute('aWay', strip.getAttribute('uv')); strip.deleteAttribute('uv'); strip.deleteAttribute('normal');
  return (['fire', 'lightning', 'life'] as const).flatMap(e => [new THREE.Mesh(strip, paints(e, TRAIL_VERTEX, TRAIL)), ...[0, 1].map(front => new THREE.Mesh(square, paints(e, COAT_VERTEX, COAT, front)))]);
}

const STEPS = 44, OUT = 0.5, IN = 1.02;
class Trail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; e: Element = 'fire';
  private readonly paints = new Paints(TRAIL_VERTEX, TRAIL);
  private readonly at = new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 6), 3); private readonly way = new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 4), 2);
  private move = -1; private weapon: WeaponName = 'thorn_sword'; private from!: Stance; private fromBlade!: Blade; private ms = 0; private where: Spot & { turn: number } = { x: 0, z: 0, turn: 0 }; private readonly spot = new THREE.Vector3();
  constructor() {
    const shape = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    shape.setAttribute('position', this.at); shape.setAttribute('aWay', this.way); shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, this.paints.of('fire')); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 8;
  }
  begin(e: Element, weapon: WeaponName, move: number, from: Stance, fromBlade: Blade) { this.e = e; this.weapon = weapon; this.move = move; this.from = from; this.fromBlade = fromBlade; this.ms = 0; }
  stop() { this.move = -1; this.mesh.visible = false; }
  /** Moves it on, and says where its light is and how strong. */
  frame(ms: number, now: number, me: Spot, turn: number) {
    if (this.move < 0) return null;
    this.ms += ms; const cut = cutOf(this.weapon, this.move), end = cut.from + cut.for, { tail, fade } = EDGE[this.e], t = this.ms;
    if (t < end) this.where = { x: me.x, z: me.z, turn };
    if (t > end + fade) { this.stop(); return null; }
    this.mesh.visible = t > cut.from + 8; if (!this.mesh.visible) return null;
    // It is as long as the whole cut, and shrinks from its beginning once the blade has stopped.
    const last = Math.min(t, end), first = Math.max(cut.from, Math.min(end - 25, cut.from + Math.max(0, t - cut.from - tail) * 0.55)), left = 1 - clamp((t - end) / fade) ** 1.6, { x, z } = this.where;
    let along = 0, px = 0, py = 0, pz = 0, from = 0;
    for (let i = 0; i <= STEPS; i++) {
      // The way is always cut into the same parts, so that nothing in it slides while it grows.
      const held = cutting(this.weapon, this.move, cut.from + (last - 0.01 - cut.from) * i / STEPS, this.from, this.fromBlade), pose = poseOf(held.stance, held.blade, this.where.turn, 0, held.hop);
      [-OUT, IN].forEach((y, k) => { onBlade(this.where, pose, BLADE + 0.03 - y / GROWN, this.spot); const qx = x + (this.spot.x - x) * GROWN, qy = Math.max(0.03, this.spot.y), qz = z + (this.spot.z - z) * GROWN; this.at.setXYZ(i * 2 + k, qx, qy, qz); });
      onBlade(this.where, pose, BLADE + 0.03, this.spot); const qx = x + (this.spot.x - x) * GROWN, qy = this.spot.y, qz = z + (this.spot.z - z) * GROWN;
      if (i) along += Math.hypot(qx - px, qy - py, qz - pz); px = qx; py = qy; pz = qz;
      if (cut.from + (last - cut.from) * i / STEPS <= first) from = along;
      this.way.setXY(i * 2, along, -OUT); this.way.setXY(i * 2 + 1, along, IN);
    }
    this.at.needsUpdate = this.way.needsUpdate = true; this.mesh.material = this.paints.of(this.e); tune(this.mesh.material, this.e, now, left);
    const { uFrom, uTo } = this.mesh.material.uniforms; uFrom!.value = from; uTo!.value = along;
    return { x: px, y: Math.max(0.3, py), z: pz, power: 0.8 * left };
  }
}
/** The trails of the last cuts. One can still fade while the next begins. */
export class Trails {
  readonly group = new THREE.Group(); private readonly all = [new Trail(), new Trail(), new Trail()]; private next = 0;
  constructor() { this.group.add(...this.all.map(t => t.mesh)); }
  begin(...a: Parameters<Trail['begin']>) { this.all[this.next++ % 3]!.begin(...a); }
  clear() { this.next = 0; for (const t of this.all) t.stop(); }
  frame(ms: number, now: number, me: Spot, turn: number) { return this.all.map(t => t.frame(ms, now, me, turn)).filter(l => l !== null); }
}

/** What lies on the blade and around it, wherever it is held. */
export class Coat {
  readonly group = new THREE.Group();
  private readonly parts = [0, 1].map(front => { const paint = new Paints(COAT_VERTEX, COAT, front), mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paint.of('fire')); mesh.frustumCulled = false; mesh.renderOrder = front ? 7 : 1; this.group.add(mesh); return { paint, mesh, front }; });
  private readonly hand = new THREE.Vector3(); private readonly tip = new THREE.Vector3(); private readonly side = new THREE.Vector3();
  static light(e: Element) { return LOOK[e][EDGE[e].light]; }
  static glow(e: Element) { return EDGE[e].glow; }
  frame(e: Element | null, now: number, me: Spot, pose: Pose, eye: THREE.Vector3, roused: number) {
    this.group.visible = !!e && !!pose.blade; if (!e || !pose.blade) return null;
    onBlade(me, pose, 0, this.hand); onBlade(me, pose, BLADE, this.tip); this.side.subVectors(this.tip, this.hand).cross(eye); if (this.side.lengthSq() < 1e-5) this.side.set(1, 0, 0); this.side.normalize();
    // Seen from its end a blade is short, and what is on it gets as much narrower.
    { const way = new THREE.Vector3().subVectors(this.tip, this.hand); way.addScaledVector(eye, -way.dot(eye)); this.side.multiplyScalar(Math.max(0.5, Math.min(1, way.length() / BLADE * 1.25))); }
    for (const { paint, mesh, front } of this.parts) { mesh.material = paint.of(e); tune(mesh.material, e, now, roused); const u = mesh.material.uniforms; u.uSolid!.value *= 0.35 + 0.65 * roused; u.uHand!.value = this.hand; u.uTip!.value = this.tip; u.uSide!.value = this.side; u.uNear!.value = front ? 0.16 : -0.06; }
    return { x: (this.hand.x + this.tip.x) / 2, y: Math.max(0.2, (this.hand.y + this.tip.y) / 2), z: (this.hand.z + this.tip.z) / 2 };
  }
}
