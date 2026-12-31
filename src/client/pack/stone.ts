// Weapons whose power sits in one part of them: the stone in the curl of a staff or in the hoop of a wand. An element is in that stone and nowhere else on such a weapon, or all of it would look like a big torch.
// The stone itself is painted over with what burns or flows inside it, and one card around it has its light and one small thing that the element does there. That is two calls to the graphics chip for each element, and nothing flies off.
import * as THREE from 'three';
import type { WeaponName } from '../../rules/features/combat';
import { clamp } from '../../rules/numbers';
import { tuned } from '../tune';
import { carriedOn, SIZE, wielded } from '../view/people';
import { ROOM } from '../view/room';
import { linear, NOISE } from './field';
import { aside } from './fx';
import { ALL, LOOK, type Element } from './look';
import { fades } from '../others';

/** The stone in a weapon, in tiles from the hand: how far up it is and how far it reaches from there. Only what a weapon strikes with its magic counts, and not a jewel on a blade. A new staff or wand needs its line here. */
export interface Core { readonly y: number; readonly wide: number; readonly tall: number }
const CORES: { readonly [W in WeaponName]?: Core } = {
  bloom_staff: { y: 1.04, wide: 0.115, tall: 0.13 }, cloud_staff: { y: 0.735, wide: 0.12, tall: 0.18 }, moonwood_lantern: { y: 0.72, wide: 0.17, tall: 0.15 }, storm_staff: { y: 0.58, wide: 0.115, tall: 0.2 },
};
export const coreOf = (weapon: string): Core | undefined => (CORES as { readonly [name: string]: Core | undefined })[weapon];

export const STONE = tuned('bloom_staff', 'Element in the stone', { light: 0.62, far: 0.46, does: 1, back: 0.7, strikes: 0.2 }, {
  light: ['Light around the stone', 0, 1.5], far: ['How far its light reaches, tiles', 0.2, 1], does: ['Size of what the element does there', 0, 2], back: ['Light on the back', 0, 1], strikes: ['How much bigger in an attack', 0, 1.5],
});
/** Half of the card, in tiles, for a weapon of the usual size. */
const CARD = 0.62;

/** Where one color ends and the next begins, as in edge.ts. */
const PART = /* glsl */`float part(float at, float x) { float w = min(fwidth(x), .12)*.75 + 1e-5; return smoothstep(at - w, at + w, x); }
vec3 tones(vec3 c[4], float x) { return mix(mix(mix(c[0], c[1], part(.26, x)), c[2], part(.52, x)), c[3], part(.8, x)); }`;
const INSIDE_VERTEX = /* glsl */`out vec3 vAt, vN; void main() { vAt = position*${SIZE}; vN = normalize(mat3(viewMatrix)*mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position + normal*${(0.006 / SIZE).toFixed(3)}, 1.); }`;
/** Brightest in its middle, as if the light came from deep inside, with something that streams through it. With two elements each has its own part of the stone. */
const INSIDE = /* glsl */`precision highp float; in vec3 vAt, vN; out vec4 o; ${NOISE} ${PART}
uniform float uTime, uTwo, uRoused; uniform int uKind, uKind2; uniform vec3 uColors[4], uColors2[4];
float inside(int kind, float deep, vec2 q) {
  if (kind == 1) { float a = abs(ns(q*9. + floor(uTime*7.)*3.7) - .5); return max(deep*.62, 1. - a*9.); }
  float slow = kind == 0 ? 1.6 : kind == 4 ? .8 : .6, n = ns(q*13. - vec2(0., uTime*slow)); return deep*.95 + (n - .5)*(kind == 5 || kind == 2 ? .3 : .75);
}
void main() {
  float deep = clamp(normalize(vN).z, 0., 1.); deep = deep*deep*(.94 + .06*sin(uTime*3.)) + .12*uRoused; vec2 q = vec2(vAt.x + vAt.z, vAt.y);
  vec3 c = tones(uColors, inside(uKind, deep, q));
  if (uTwo > .5) c = mix(c, tones(uColors2, inside(uKind2, deep, q + 3.)), part(.5, .5 + 4.*(vAt.x*cos(uTime*.5) + vAt.z*sin(uTime*.5)) + .5*(ns(q*11. + uTime*.4) - .5)));
  o = vec4(screen(c), 1.);
}`;
/** The card faces the eye. vAt is in tiles, with the middle of the stone in 0 and up as up in the picture. */
const AROUND_VERTEX = /* glsl */`uniform vec3 uAt; uniform float uSize; out vec2 vAt; void main() { vAt = position.xy*${(CARD * 2).toFixed(2)}; vec4 v = viewMatrix*vec4(uAt, 1.); v.xy += vAt*uSize; v.z += .14*uSize; gl_Position = projectionMatrix*v; }`;
const AROUND = /* glsl */`precision highp float; in vec2 vAt; out vec4 o; ${NOISE} ${PART} ${ROOM}
uniform float uTime, uStep, uRoused, uLit, uStone, uLight, uFar, uDoes; uniform int uKind; uniform vec2 uLean; uniform vec3 uColors[4], uGlow;
const float TAU = 6.28318;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
/** x: how far inside a shape, y: how bright. */
vec2 over(vec2 a, vec2 b) { return b.x > 0. ? b : a; }
float kite(vec2 p, float w, float h) { float m = h*.35; return min(w*(p.y < m ? mix(.6, 1., p.y/m) : (h - p.y)/(h - m)) - abs(p.x), p.y); }
void main() {
  float r = length(vAt), S = uStone, A = uRoused, T = uTime, D = uDoes*(.85 + .65*A); vec2 p = vAt, e = vec2(-1., 0.); float ray = 0.;
  if (uDoes > .01) {
  if (uKind == 0 || uKind == 4) {
    // Small flames that lick up around the stone, and lean back when it moves.
    vec2 up = normalize(vec2(0., 1.) - uLean); p = vec2(dot(p, vec2(up.y, -up.x)), dot(p, up)); float slow = uKind == 0 ? 1. : .55, L = S + .2*D, y = (p.y + S*.35)/(L + S*.35);
    p.x += .05*sin(p.y*13. - T*7.*slow)*clamp(y, 0., 1.);
    float n = ns(vec2(p.x*15. + 7., p.y*8. - T*5.5*slow)), w = S*1.32*(y < .3 ? sqrt(max(0., 1. - pow((.3 - y)/.62, 2.))) : pow(max(0., 1. - (y - .3)/.7), .75)), d = w - abs(p.x) - (n - .3)*.13*smoothstep(.05, .7, y)*D; if (y < -.32) d = -1.;
    e = vec2(d, .1 + d/S*.9);
  } else if (uKind == 1) {
    // Sparks that jump from one spot of the stone to another.
    float an = atan(p.y, p.x); for (int k = 0; k < 3; k++) { float K = float(k), a = h1(vec2(uStep, K + 3.)), on = h1(vec2(uStep, K + 11.)); if (on > .45 + .5*A) continue;
      float off = mod(an - a*TAU + TAU*1.5, TAU) - TAU*.5, half_ = .55 + .4*on, t = off/half_; if (abs(t) > 1.) continue; float c = S*1.02 + (.085*D)*(1. - t*t) + (nl(vec2(off*7. + uStep, K)) - .5)*.09*D, d = (.021 + .006*A)*(1. - t*t*.7) - abs(r - c)*.8; e = over(e, vec2(d, d > .008 ? 1. : .1)); }
  } else if (uKind == 2) {
    // Ice that stands out of it.
    for (int k = 0; k < 6; k++) { float K = float(k), a = h1(vec2(K, 5.)); vec2 q = rot(-(K + .5*a)/6.*TAU)*p; q.y -= S*.8; float w = .038 + .014*a; vec2 v = vec2(kite(q, w, (.13 + .08*a)*D), q.x > w*.2 ? .3 : q.x > -w*.4 ? .65 : 1.); e = over(e, v); }
  } else if (uKind == 3) {
    // Two bands of air that run around it.
    for (int k = 0; k < 2; k++) { float K = float(k), an = fract(atan(p.y*1.25, p.x)/TAU + .5*K + T*.42), c = S*1.12 + .1*D*an, w = .03*D*smoothstep(0., .12, .62 - an)*smoothstep(0., .5, an), d = an < .62 ? w - abs(length(p*vec2(1., 1.25)) - c) : -1.; e = over(e, vec2(d, d > .009 ? 1. : .3)); }
  } else if (uKind == 5) {
    // Rays of light that come out of it, turn slowly and fade as they go.
    float n = 9., u = fract(atan(p.x, p.y)/TAU + T*.025)*n, i = floor(u), long_ = (.13 + .13*h1(vec2(i, 4.)) + .03*sin(T*1.7 + i*2.4))*D, at = max(0., r - S*.8), off = abs(fract(u) - .5)*TAU*r/n, wide = .028*(1. - .6*at/long_);
    if (at < long_) ray = (1. - smoothstep(wide*.45, wide, off))*pow(1. - at/long_, 1.2)*.95*smoothstep(S*.75, S*1.1, r);
  } else {
    // A shoot that winds around it, with two leaves.
    for (int k = 0; k < 2; k++) { float K = float(k), a = T*.9 + K*3.1416; vec2 q = rot(.5)*p, c = vec2(cos(a), sin(a)*.62)*(S + .085*D); float an = mod(a - atan(q.y/.62, q.x), TAU), ring = length(q/vec2(1., .62)) - (S + .085*D), d = an < 2.3 ? .017*(1. - an/2.3) - abs(ring)*.62 : -1.; e = over(e, vec2(d, .45));
      vec2 l = q - c; float go = a + 1.5708; l = rot(-go - .5)*l/(.1*D); l.y -= .12*sin(l.x*2.); float w = .5*(1. - l.x*l.x) - abs(l.y); e = over(e, vec2(w*.08, w < .1 ? .1 : abs(l.y) < .07 ? .35 : l.y > 0. ? .9 : .6)); }
  }
  }
  float solid = smoothstep(-.004, .004, e.x)*uLit;
  // The stone stays in sight: what lies in front of it is thin.
  if (uKind == 0 || uKind == 4) solid *= mix(.12, 1., smoothstep(S*.55, S*1.02, r));
  float g = max(0., 1. - r/uFar); g = g*g*uLight*(1. + .06*sin(T*2.7)); if (uKind == 4) g *= 1.25;
  vec3 light = uGlow*(uKind == 4 ? .55 : 1.); float hides = g*(uKind == 4 ? .8 : .42);
  o = mix(vec4(light*g, hides), vec4(screen(tones(uColors, clamp(e.y, 0., 1.))), 1.), solid)*room(vAt/${CARD.toFixed(2)});
  ray *= uLit; o = mix(o, vec4(screen(mix(uColors[2], uColors[3], .6)), 1.), ray);
  if (o.a < .003) discard;
}`;
const four = (e: Element) => { const { deep, middle, bright, core } = LOOK[e]; return [deep, middle, bright, core].map(linear); };
const plain = (c: string) => new THREE.Vector3(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255));
const of = (value: unknown) => ({ value });
const none = () => [0, 0, 0, 0].map(() => new THREE.Vector3());
const insidePaint = () => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: INSIDE_VERTEX, fragmentShader: INSIDE, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, uniforms: { uTime: of(0), uTwo: of(0), uRoused: of(0), uKind: of(0), uKind2: of(0), uColors: of(none()), uColors2: of(none()) } });
const aroundPaint = () => fades(new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: AROUND_VERTEX, fragmentShader: AROUND, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uAt: of(new THREE.Vector3()), uSize: of(1), uTime: of(0), uStep: of(0), uRoused: of(0), uLit: of(1), uStone: of(0.12), uLight: of(0), uFar: of(0.5), uDoes: of(1), uKind: of(0), uLean: of(new THREE.Vector2()), uColors: of(none()), uGlow: of(new THREE.Vector3()) },
}), 'whole');
const SQUARE = new THREE.PlaneGeometry(1, 1);

const cut = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** Only the stone out of the shape that is drawn in the hand, so that it fits whatever it looks like. */
function stoneOf(shape: THREE.BufferGeometry, core: Core): THREE.BufferGeometry {
  const known = cut.get(shape); if (known) return known;
  const at = shape.getAttribute('position'), normal = shape.getAttribute('normal'), { index } = shape, many = index ? index.count : at.count, places: number[] = [], normals: number[] = [];
  const isIn = (i: number) => Math.hypot(at.getX(i) * SIZE / core.wide, (at.getY(i) * SIZE - core.y) / core.tall, at.getZ(i) * SIZE / core.wide) < 1.1;
  for (let i = 0; i < many; i += 3) {
    const corners = [0, 1, 2].map(k => (index ? index.getX(i + k) : i + k)); if (!corners.every(isIn)) continue;
    for (const c of corners) { places.push(at.getX(c), at.getY(c), at.getZ(c)); normals.push(normal.getX(c), normal.getY(c), normal.getZ(c)); }
  }
  const stone = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(places, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); cut.set(shape, stone); return stone;
}

const spot = new THREE.Vector3(), goes = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), size = new THREE.Vector3();
/** What the elements do in the stone of one person's weapon, in the hand and on the back. */
export class Stone {
  readonly group = new THREE.Group();
  private readonly inside = aside(() => new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(SQUARE, insidePaint()));
  private readonly cards: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  /** Where it was in the last picture, and how it moves, evened out a little, in tiles a second. */
  private readonly at = new THREE.Vector3(); private readonly speed = new THREE.Vector3();
  private who = -1; private core: Core | null = null; private ms = 0; private known = false;
  constructor() {
    // The weapon gets its place only after everyone is posed, as for the coat of a blade (edge.ts).
    const follower = new THREE.Object3D(); follower.updateMatrixWorld = () => this.follow();
    // After whoever holds it, and before anything that is see-through.
    this.inside.renderOrder = 1.1; this.inside.frustumCulled = false; this.inside.matrixAutoUpdate = this.inside.matrixWorldAutoUpdate = false;
    this.group.add(follower, this.inside); this.group.visible = false;
  }
  hide() { this.group.visible = false; this.known = false; }
  dispose() { this.inside.material.dispose(); for (const c of this.cards) c.material.dispose(); }
  /** roused: from 0, at rest, to 1 in an attack. ms: since the last picture, and 0 while a blow stands still. Returns where its light is. */
  frame(who: number, core: Core, elements: readonly Element[], roused: number, now: number, ms: number): THREE.Vector3 | null {
    const has = carriedOn.get(who); this.group.visible = !!has; if (!has) { this.known = false; return null; }
    const drawn = clamp(((wielded.get(who)?.drawn ?? 0) - 0.35) / 0.65), [first, second] = elements as [Element, Element?], u = this.inside.material.uniforms;
    this.who = who; this.core = core; this.ms += ms; this.inside.geometry = stoneOf(has.shape, core);
    u.uTime!.value = now / 1000 % 600; u.uRoused!.value = roused; u.uKind!.value = ALL.indexOf(first); u.uColors!.value = four(first); u.uTwo!.value = Number(!!second); if (second) { u.uKind2!.value = ALL.indexOf(second); u.uColors2!.value = four(second); }
    while (this.cards.length < elements.length) { const card = aside(() => new THREE.Mesh(SQUARE, aroundPaint())); card.frustumCulled = false; card.renderOrder = 7; this.cards.push(card); this.group.add(card); }
    this.cards.forEach((card, i) => {
      const e = elements[i]; card.visible = !!e; if (!e) return; const c = card.material.uniforms;
      c.uTime!.value = now / 1000 % 600; c.uStep!.value = Math.floor(now / 95) % 97; c.uRoused!.value = roused; c.uLit!.value = drawn; c.uKind!.value = ALL.indexOf(e); c.uColors!.value = four(e); c.uGlow!.value = plain(LOOK[e].glow);
      c.uStone!.value = (core.wide + core.tall) / 2; c.uDoes!.value = STONE.does * drawn; c.uFar!.value = Math.min(CARD, STONE.far * (0.75 + 0.25 * drawn + 0.3 * roused));
      c.uLight!.value = STONE.light * (STONE.back + (1 - STONE.back) * drawn + STONE.strikes * roused) / elements.length ** 0.5;
    });
    return this.known ? this.at : null;
  }
  private follow() {
    const has = this.group.visible ? carriedOn.get(this.who) : undefined; if (!has || !this.core) return;
    has.joint.updateWorldMatrix(true, false); const { matrixWorld } = has.joint; this.inside.matrixWorld.copy(matrixWorld);
    spot.set(0, this.core.y / SIZE, 0).applyMatrix4(matrixWorld); const seconds = this.ms / 1000; this.ms = 0;
    if (!this.known) this.speed.set(0, 0, 0); else if (seconds > 0) this.speed.lerp(goes.subVectors(spot, this.at).divideScalar(seconds), 1 - Math.exp(-seconds * 18));
    this.known = true; this.at.copy(spot); const big = size.setFromMatrixScale(matrixWorld).y / SIZE;
    for (const { visible, material: { uniforms: c } } of this.cards) if (visible) { c.uAt!.value.copy(spot); c.uSize!.value = big; }
  }
  /** Which way flames lean, as seen in the picture. */
  lean(facing: THREE.Quaternion) {
    right.set(1, 0, 0).applyQuaternion(facing); up.set(0, 1, 0).applyQuaternion(facing);
    for (const { material: { uniforms: c } } of this.cards) c.uLean!.value.set(this.speed.dot(right), this.speed.dot(up)).multiplyScalar(0.12).clampLength(0, 1.6);
  }
}
/** For the loading screen, so that the first staff with an element is no surprise for the graphics chip. */
export const stones = (): THREE.Object3D[] => { const shape = new THREE.PlaneGeometry(0.01, 0.01); return [new THREE.Mesh(shape, insidePaint()), new THREE.Mesh(shape, aroundPaint())]; };
