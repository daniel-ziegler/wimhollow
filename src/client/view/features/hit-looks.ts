// What a weapon does where it hits: the item's half of a hit. The enemy's half, such as the petals of an imp, is in hit-marks.ts.
// Nothing here is a finished picture for one weapon. A hit is put together from four things, and a new weapon needs only its line in client/makings/matter.ts:
//   how it hits (`wayOf`) and which way the weapon really went, what it is made of (MATERIALS there), what powers it (POWERS there), and how heavy the blow is.
// The element is no second effect on top. It works on the material: metal gets hot and cools down again, thistle catches fire and burns away, lightning jumps from one splinter to the next, and life lets the pieces float and glow.
// There are three ways of showing it. The game has `splinters`, and `star` is the one from before, in combat.ts. ?test=feel switches between them, and every number in HIT_LOOKS is a slider there.
import * as THREE from 'three';
import { kinOf, moveIn, WEAPONS, type WeaponName } from '../../../rules/features/combat';
import { clamp, mix } from '../../../rules/numbers';
import type { Knob } from '../../tune';
import type { fightOf } from '../../fight';
import type { Game } from '../../game';
import { linear, NOISE } from '../../pack/field';
import { ALL, LOOK, type Element } from '../../pack/look';
import { wielded } from '../people';
import { ROOM, SPARE } from '../room';
import type { Bits } from './bits';
import { FACING } from './combat';
import { throwOff } from './hit-marks';
import { MATERIAL_IDS, MATERIALS, type Shred } from '../../makings/matter';
import { mixOf, type Breaking, type Mix } from '../../makings/mix';
import { acrossOf, BLUNT, CUT, LIGHT, STAB, wayOf, type Way } from '../../makings/ways';
import { share } from '../../others';
import { onFoes, PIECES, spares } from '../../on-foes';

export type HitLook = 'star' | 'splinters' | 'edge' | 'splash';
/** size: how big it is, in tiles from its middle. last: milliseconds. pieces: how many fly off, before heavy blows and crowds change that. fast: how fast they are. power: how much the element does to the material. finish: how much bigger the last blow of a combo is. heavy: how much of a heavy blow's weight shows. squeeze: how far the enemy is pressed together along the blow. crowd: how much less there is for each one more that the same swing hits. */
export interface HitNumbers { size: number; last: number; pieces: number; fast: number; power: number; finish: number; heavy: number; squeeze: number; crowd: number }
/** Tobias set those of the splinters on 28 December 2026, together with PARTS in client/makings/mix.ts, which makes the pieces far fewer. */
export const HIT_LOOKS: Record<HitLook, HitNumbers> = {
  star: { size: 1, last: 180, pieces: 0, fast: 1, power: 1, finish: 1, heavy: 0.6, squeeze: 0, crowd: 0 },
  splinters: { size: 0.61, last: 95, pieces: 14, fast: 1.35, power: 1, finish: 1.3, heavy: 0.5, squeeze: 0.1, crowd: 0.08 },
  edge: { size: 0.95, last: 300, pieces: 8, fast: 0.8, power: 1, finish: 1.3, heavy: 0.4, squeeze: 0.14, crowd: 0.06 },
  splash: { size: 1.3, last: 330, pieces: 7, fast: 1, power: 1, finish: 1.3, heavy: 0.4, squeeze: 0.16, crowd: 0.07 },
};
export const HIT_NAMES: Record<HitLook, string> = { splinters: 'Splinters', edge: 'Bite of the blade', splash: 'Splash', star: 'Star (before)' };
/** The look that is drawn now. Only ?test=feel changes it. */
export const hitLook: { now: HitLook } = { now: 'splinters' };

const WORDS: Record<keyof HitNumbers, readonly [name: string, min: number, max: number, step: number]> = {
  size: ['Size', 0.2, 2, 0.01], last: ['How long it stays', 60, 900, 5], pieces: ['Pieces that fly off', 0, 40, 1], fast: ['How fast they fly', 0.2, 2.5, 0.05], power: ['How much the element does', 0, 2, 0.05],
  finish: ['Bigger on the last hit', 1, 2.5, 0.05], heavy: ['Bigger for heavy blows', 0, 2, 0.05], squeeze: ['Enemy gets squeezed', 0, 0.6, 0.01], crowd: ['Less in a crowd', 0, 0.25, 0.01],
};
const OWN = structuredClone(HIT_LOOKS);
/** What does nothing in a look has no slider. */
const without: Partial<Record<HitLook, readonly (keyof HitNumbers)[]>> = { star: ['pieces', 'fast', 'power', 'finish', 'squeeze', 'crowd'] };
export const hitKnobs = (look: HitLook = hitLook.now): readonly Omit<Knob, 'item'>[] => (Object.keys(WORDS) as (keyof HitNumbers)[]).filter(key => !without[look]?.includes(key)).map(key => {
  const [name, min, max, step] = WORDS[key];
  return { part: `Hit effect: ${HIT_NAMES[look]}`, key, name, min, max, step, was: OWN[look][key], get: () => HIT_LOOKS[look][key], set: value => { HIT_LOOKS[look][key] = value; } };
});

/** How large the hits of other people are next to your own. */
const OTHERS = 0.65;
/** The shapes that the shader knows. */
const NEEDLE = 0, SPINE = 1, FLUFF = 2, DOT = 3, ARC = 4, EDGE = 5, SPLASH = 6, DENT = 7, LEAF = 8, WINK = 9, CHIP = 10, SHARD = 11;
const SHREDS: Record<Shred, number> = { needle: NEEDLE, spine: SPINE, fluff: FLUFF, dot: DOT, chip: CHIP, shard: SHARD, petal: LEAF };
const MOST = 260;
const VERTEX = `in vec3 aAt, aX, aY; in vec4 aHow, aMore; out vec2 vP; flat out vec2 vHalf; flat out vec4 vHow, vMore;
void main() { vec2 at = position.xy*${SPARE}; vHalf = vec2(length(aX), length(aY)); vP = at*vHalf; vHow = aHow; vMore = aMore;
  // Drawn a little closer than it is, so that whoever was hit doesn't hide it. Trees and people in front still do.
  vec4 v = viewMatrix*vec4(aAt + aX*at.x + aY*at.y, 1.); v.z += .62; gl_Position = projectionMatrix*v; }`;
// p is in tiles, and x goes along the way of the piece or the weapon. vHow: shape, how much of its time is over, a number of its own, how it hits. vMore: material, element (-1 for none), how strong that is, whether it burns away, and behind the point how much fainter it is.
// D says how far inside a point is, L how bright the material is there from 0 to 1, and K how hot.
const FRAGMENT = `precision highp float; in vec2 vP; flat in vec2 vHalf; flat in vec4 vHow, vMore; out vec4 o; uniform float uTime; uniform vec3 uMatter[${MATERIAL_IDS.length * 4}], uPower[${ALL.length * 4}]; uniform float uRough[${MATERIAL_IDS.length}]; ${NOISE} ${ROOM}
float out3(float t) { t = 1. - clamp(t, 0., 1.); return 1. - t*t*t; }
float ease(float t) { return smoothstep(0., 1., t); }
float D, L, K; int matter; bool thorny;
/** The stuff itself, for the large shapes. s goes along the way it was torn, c across, both in tiles. f: how thick it is here, and old: how far it has come apart. */
void stuff(float s, float c, float f, float old, float seed) {
  float n = ns(vec2(s*3.4 + seed*31., c*(thorny ? 9. : 30.) + seed*17.)), m = ns(vec2(s*8. + seed*7., c*(thorny ? 22. : 64.)));
  if (thorny) {
    // Thorns stand off both sides and lean back, like on the stem.
    float t = fract(s*6.5 + abs(c)*5. + seed), tall = (1. - t)*.085*smoothstep(0., .05, f); f = f*.8 + tall;
    D = f - abs(c) - old*(n*.26 + m*.08); L = abs(c) < f*.36 ? .55 + .45*step(.45, m) : n*.4;
  } else {
    // Brushed metal: fine lines that run along, and it comes apart into splinters along them.
    D = f - abs(c) - old*(n*.7 + m*.3)*.3; float e = abs(c)/max(f, .004); L = e < .34 ? .95 : e < .62 ? .5 + .4*step(.5, m) : .12 + .4*step(.62, n);
  }
}
void main() {
  int shape = int(vHow.x + .5), e = int(floor(vMore.y + .5)); float q = vHow.y, seed = vHow.z, way = vHow.w; matter = int(vMore.x + .5); thorny = uRough[matter] > .5; vec2 p = vP, u = vP/vHalf;
  D = -1.; L = .5; K = 1. - q; float w = max(fwidth(vP.x), fwidth(vP.y)), shrink = 1. - ease((q - .55)/.45);
  if (shape == ${NEEDLE}) {
    float a = abs(u.x + .15), f = max(0., 1. - a/(u.x < -.15 ? .85 : 1.15)); D = (f*shrink - abs(u.y))*vHalf.y; float turn = sin(q*26. + seed*40.);
    L = u.y*sign(turn) > 0. ? .95 : turn*turn > .5 ? .6 : .35; K += .25*u.x;
  } else if (shape == ${SPINE}) {
    float c = u.y + .35*(u.x*u.x - .4), f = pow(max(0., .5 - .5*u.x), .7); D = (f*.8*shrink - abs(c))*vHalf.y; L = c > .05 ? .45 : .1; if (u.x > .45) L = .7; D = min(D, (1. + u.x)*vHalf.x);
  } else if (shape == ${FLUFF}) {
    // A tuft of down: fine hairs that open from one point.
    vec2 h = vec2(u.x + .75, u.y); float a = atan(h.y, h.x), r = length(h), open = .45 + .6*ease(q*4.), i = a/open*4.; float hair = .5 - abs(fract(i + .5) - .5), tall = 1.6 - .28*abs(floor(i + .5))*.6;
    D = abs(a) < open*1.1 && r < tall*shrink ? (.34*(1. - r/tall*.6) - abs(fract(i + .5) - .5)*max(r, .16)*1.5)*vHalf.y*.8 : -1.; if (r < .3) D = max(D, (.3 - r)*vHalf.y); L = r < .32 ? .1 : r > .75 ? .95 : .7;
  } else if (shape == ${DOT}) { D = (shrink - length(u))*vHalf.x; L = length(u + vec2(.2, -.25)) < .45 ? .95 : .5; }
  else if (shape == ${CHIP}) {
    // A flat bit with a grain, that tumbles.
    float turn = .35 + .65*abs(cos(q*17. + seed*30.)); vec2 c = vec2(u.x + .25*u.y, u.y/turn); D = (.8*shrink - max(abs(c.x), abs(c.y)))*min(vHalf.x, vHalf.y); L = abs(c.y - .3) < .16 ? .1 : turn > .7 ? .7 : .4;
  } else if (shape == ${SHARD}) {
    // Glassy, with three sides.
    float turn = sin(q*20. + seed*40.), f = u.x < -.2 ? (u.x + 1.)/.8 : (1. - u.x)/1.2; D = (f*shrink - abs(u.y + .2*turn*f))*vHalf.y; L = u.y > .25*u.x + .1*turn ? .95 : u.y > -.35 ? .6 : .35;
  } else if (shape == ${LEAF}) { float f = .95*(1. - u.x*u.x)*shrink; D = (f - abs(u.y))*vHalf.y; L = abs(u.y) < .12 ? .95 : u.y > 0. ? .62 : .35; }
  else if (shape == ${ARC}) {
    // Sharp corners from one piece to the other, new ones about twenty times a second.
    float t = u.x*.5 + .5, step1 = floor(uTime*22. + seed*9.), n = floor(clamp(vHalf.x*2.*7., 2., 9.)), i = floor(t*n), f = fract(t*n);
    float a = i < .5 ? .5 : h1(vec2(i, step1 + seed*50.)), b = i > n - 1.5 ? .5 : h1(vec2(i + 1., step1 + seed*50.)), c = (mix(a, b, f) - .5)*1.5, thick = .02*(1. - q*.6)*vMore.z;
    D = abs(u.x) > .995 ? -1. : thick - abs(u.y - c)*vHalf.y*.75; L = 1.; K = D > thick*.4 ? 2. : .5;
  } else if (shape == ${WINK}) {
    // The moment of contact, as a short glare on the material.
    float f = 1. - ease(q), c = abs(u.x), k = pow(max(0., 1. - c/(.35 + .65*f)), 2.2); D = (k*f*.62 - abs(u.y))*vHalf.y; float r = way > 1.5 ? (.5*f - length(u))*vHalf.y : -1.; D = max(D, r); L = 1.; K = 1.3;
  } else if (shape == ${EDGE}) {
    // It opens along the way of the blade, and then comes apart from where it began.
    float l = vHalf.x, head = mix(-.45*l, .98*l, out3((q + .12)/.3)), tail = mix(-.98*l, .8*l, ease((q - .2)/.8)*ease((q - .2)/.8)), c = p.y - (way < .5 ? .16*(p.x*p.x/l - .35*l) : 0.), t = clamp((p.x + l)/(2.*l), 0., 1.);
    float f = (way < .5 ? .15 : .105)*l*pow(t, .8)*pow(max(0., 1. - t), .55)*2.3*(1. - .45*ease((q - .25)/.75)); f *= smoothstep(tail - .02, tail + .3*l, p.x)*smoothstep(head + .01, head - .1*l, p.x);
    // What goes in comes out on the far side in three prongs.
    if (way > .5) { float apart = .46*max(0., p.x + .25*l)*(.5 + .5*out3(q/.5)); if (abs(c) > apart*.5) { c = abs(c) - apart; f *= .62*step(p.x, .62*l + .1*l*seed); } }
    stuff(p.x - q*.5, c, f, ease((q - .22)/.78), seed); if (p.x > head || p.x < tail) D = -1.; K = 1.25 - q*1.15 - .35*(head - p.x)/(2.*l);
  } else {
    float a = atan(p.y, p.x), r = length(p), far = vHalf.x, all = 6.2832;
    if (shape == ${DENT}) {
      // A flat blow: the stuff is driven out all around where it landed.
      float wild = h1(vec2(floor((a + 3.1416)*2.4), floor(seed*40.))), R = far*(.3 + .5*out3(q/.6))*(.85 + .3*ns(vec2(a*1.6, seed*30.))), f = .15*far*(.35 + .9*wild)*(1. - .6*ease(q)); float rays = pow(abs(sin(a*(thorny ? 5.5 : 4.5) + seed*9.)), thorny ? 5. : 9.);
      stuff(a*R*1.2, (r - R)*(r > R ? 1. - .8*rays : 1.), f, ease((q - .02)/.8), seed); K = 1.2 - q*1.1 + .3*(R - r)/far;
    } else {
      // One body of it that is thrown along the way, tears into tongues, and lets go where it began.
      bool round1 = way > 1.5; vec2 h = round1 ? p : p + vec2(.78*far, 0.); a = atan(h.y, h.x); r = length(h); float wide = round1 ? 3.1416 : way < .5 ? .62 : .36, side = round1 ? 0. : abs(a)/wide, g = round1 ? a/all*(thorny ? 18. : 12.) : a*(thorny ? 5.2 : 3.6);
      float k = floor(g + seed*20.), f = fract(g + seed*20.), tip = mix(round1 ? .22 : .42, 1., h1(vec2(round1 ? mod(k, thorny ? 18. : 12.) : k, 3. + floor(seed*30.)))), tongue = pow(max(0., 1. - abs(f - .5)*2.), thorny ? 1. : .55), reach = (round1 ? .92 : 1.7)*far*(.35 + .65*out3((q + .08)/.45)), end = reach*(1. - .55*side*side)*tip*(.52 + .48*tongue);
      float start = reach*(round1 ? .16 + .8*ease((q - .1)/.9) : .06 + .95*ease((q - .18)/.82)), n = ns(vec2(g*2.6 + seed*9., r*(thorny ? 7. : 4.) - q*4.));
      D = side > 1. ? -1. : min(min(end - r, r - start), (1. - side)*r*wide*1.2)*.8 - ease((q - (round1 ? .1 : .35))/.65)*n*(round1 ? .42 : .3); float u1 = clamp((r - start)/max(.02, end - start), 0., 1.);
      L = thorny ? (u1 > .72 ? .95 : u1 > .45 ? .6 : .2 + .3*step(.5, n)) : (f > .3 && f < .56 ? .95 : f < .3 ? .6 : n > .45 ? .6 : .35); K = 1.3 - q*1.1 - .5*u1 + .2*n;
    }
  }
  if (D <= 0.) discard;
  // What the element makes of the material here.
  float power = vMore.z; bool burns = vMore.w > .5; int m = matter*4 + (L > .85 ? 3 : L > .52 ? 2 : L > .3 ? 1 : 0); vec3 c = uMatter[m]; float a = 1.;
  // A thin darker side of its own color, so that it stands out from the grass without a line around it.
  if (D < w*1.3 && shape >= ${EDGE} && shape <= ${DENT}) c = uMatter[matter*4]*.75;
  if (e >= 0) {
    int b = e*4; float n = ns(vP*15. + seed*50. + vec2(0., -uTime*3.));
    if (e == 0) {
      // Metal is white where it was struck and cools through orange back to its own color. What burns is eaten up from outside, with a glowing rim and black behind it.
      float t = (K + (n - .5)*.4 + (L - .5)*.22)*min(1.4, power);
      if (burns) { float left = 1.08 - q*1.15*power + (n - .5)*.55; if (left < 0.) discard; t = left < .16 ? .95 : left < .3 ? .6 : left < .4 ? .32 : K > .8 ? K + L*.2 - .1 : 0.; if (left < .06) c = vec3(.02, .012, .012); else if (t > .2) c = t > .9 ? uPower[b + 3] : t > .62 ? uPower[b + 2] : t > .36 ? uPower[b + 1] : uPower[b]; }
      else if (t > .16) c = t > 1.02 ? uPower[b + 3] : t > .74 ? uPower[b + 2] : t > .45 ? uPower[b + 1] : t > .26 ? uPower[b] : mix(uPower[b], c, .55);
    } else if (e == 1) {
      // It flashes through the material, along its bright edges.
      float on = step(.42, h1(vec2(floor(uTime*24.), floor(seed*60.)))), t = K + (L - .5)*.5 + (n - .5)*.5; if (shape == ${ARC}) c = K > 1. ? uPower[b + 3] : uPower[b + 1]; else if (t*power > mix(1.05, .45, on)) c = L > .5 ? uPower[b + 3] : uPower[b + 1];
    } else {
      // It glows green from within, more and more, until only light is left.
      float t = q*1.1 + (L - .5)*.6 + (n - .5)*.35; if (t*power > .25) c = t > .95 ? uPower[b + 3] : t > .6 ? uPower[b + 2] : uPower[b + 1];
    }
  }
  a = smoothstep(0., w, D)*room(u/${SPARE}); o = vec4(screen(c), a*(1. - fract(vMore.w)*2.5));
}`;

/** A piece on its way, or one of the large shapes, which stay with the enemy (`on`). x and y: its two half sides, in tiles in the world. */
interface Piece { shape: number; way: Way; at: THREE.Vector3; goes: THREE.Vector3; falls: number; drag: number; age: number; life: number; long: number; wide: number; seed: number; matter: number; power: number; much: number; burns: boolean; /** 1, or less for what others do. */ clear: number; /** Not yet, for so many seconds. */ wait: number; /** Leaves embers behind. */ embers: number; floats: number; on: { id: number; off: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3 } | null; /** Lightning jumps from here to this one. */ to: Piece | null }
const EYE = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), x = new THREE.Vector3(), y = new THREE.Vector3(), at = new THREE.Vector3();
export interface Blow { id: number; by: number; x: number; z: number; dir: number; weapon: WeaponName; move: number; across: ReturnType<typeof acrossOf>; /** 1 for most, up to about 2. */ hard: number; element: Element | undefined; /** The enemy's own size, as in FIGURES. */ wide: number; tall: number; /** How many the same swing hit. */ among: number; /** Somebody else's: smaller, so that your own stand out in a group. */ quiet?: boolean; /** How high it was hit, if not in the middle. */ y?: number; /** From where it was struck, if that is known. */ from?: { x: number; z: number } | undefined }

/** Which way each weapon in a hand really goes, from the last few pictures. */
class Ways {
  private readonly all = new Map<number, { tip: THREE.Vector3; goes: { v: THREE.Vector3; ago: number }[] }>();
  frame(seconds: number) {
    for (const id of this.all.keys()) if (!wielded.has(id)) this.all.delete(id);
    if (seconds <= 0) return;
    for (const [id, { joint, shape, drawn }] of wielded) {
      if (drawn < 1) { this.all.delete(id); continue; }
      if (!shape.boundingBox) shape.computeBoundingBox();
      at.set(0, shape.boundingBox!.max.y, 0).applyMatrix4(joint.matrixWorld);
      const had = this.all.get(id); if (!had) { this.all.set(id, { tip: at.clone(), goes: [] }); continue; }
      for (const g of had.goes) g.ago += seconds;
      had.goes = had.goes.filter(g => g.ago < 0.07); had.goes.push({ v: at.clone().sub(had.tip).divideScalar(seconds), ago: 0 }); had.tip.copy(at);
    }
  }
  /** Its fastest moment just now, or null if it hardly moved. */
  of(id: number): THREE.Vector3 | null { let best: THREE.Vector3 | null = null; for (const { v } of this.all.get(id)?.goes ?? []) if (v.length() > (best?.length() ?? 5)) best = v; return best; }
}

export class HitMarks {
  /** What flies out of a boss goes here. */
  bits: Bits | null = null;
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly pieces: Piece[] = [];
  private readonly ways = new Ways();
  private readonly parts = ([['aAt', 3], ['aX', 3], ['aY', 3], ['aHow', 4], ['aMore', 4]] as const).map(([name, n]) => ({ name, list: new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n) }));
  private time = 0;
  constructor() {
    const shape = new THREE.PlaneGeometry(2, 2); for (const { name, list } of this.parts) { list.setUsage(THREE.DynamicDrawUsage); shape.setAttribute(name, list); }
    this.mesh = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: { uTime: { value: 0 }, uMatter: { value: [] }, uPower: { value: [] }, uRough: { value: MATERIAL_IDS.map(id => Number(MATERIALS[id].rough)) } } }), MOST);
    this.paint(); this.mesh.renderOrder = 4; // under health and damage numbers
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.count = 0;
  }
  private paint() { const u = this.mesh.material.uniforms; u.uMatter!.value = MATERIAL_IDS.flatMap(id => MATERIALS[id].colors.map(c => linear(`#${c.toString(16).padStart(6, '0')}`))); u.uPower!.value = ALL.flatMap(e => { const l = LOOK[e]; return [l.deep, l.middle, l.bright, l.core].map(linear); }); }

  /** Which way the weapon went through whoever it hit. */
  private through(b: Blow, way: Way): THREE.Vector3 {
    const ahead = new THREE.Vector3(Math.sin(b.dir), 0, Math.cos(b.dir)); if (way === STAB || way === LIGHT) return ahead;
    const real = this.ways.of(b.by);
    if (b.across === null) return real && real.y < 0 ? real.clone().normalize() : ahead.multiplyScalar(0.4).setY(-0.9).normalize();
    // Around whoever swings, at the place of this enemy, and as steep as the weapon really went.
    const from = b.from ?? { x: b.x - ahead.x, z: b.z - ahead.z }, out = new THREE.Vector3(b.x - from.x, 0, b.z - from.z).normalize(), along = new THREE.Vector3(out.z, 0, -out.x), side = real ? Math.sign(real.dot(along)) || 1 : b.across || 1;
    return along.multiplyScalar(side).addScaledVector(out, 0.15).setY(real ? Math.max(-0.7, Math.min(0.7, real.y / Math.max(1, Math.hypot(real.x, real.z)))) : -0.15).normalize();
  }

  show(b: Blow, facing: THREE.Quaternion) {
    const look = hitLook.now; if (look === 'star' || spares(b.by)) return;
    const l = HIT_LOOKS[look], way = wayOf(b.weapon, b.across), mixed = mixOf(b.weapon, b.element, null), made = mixed.making.material, power = mixed.element, last = b.move === WEAPONS[b.weapon].moves.length - 1 && moveIn(b.weapon, b.move).stagger >= 9;
    const less = 1 + l.crowd * (b.among - 1), weight = (1 + (b.hard - 1) * l.heavy) * (last ? l.finish : 1) * (b.quiet ? OTHERS : 1), size = l.size * weight * (way === LIGHT ? 0.8 : 1) * (mixed.item.sorts.every(s => s.shape === 'dot') ? 0.6 : 1) / Math.sqrt(less);
    EYE.set(0, 0, 1).applyQuaternion(facing); this.paint();
    const through = this.through(b, way), matter = MATERIAL_IDS.indexOf(made), high = b.y ?? Math.min(1.15, Math.max(0.45, b.tall * 0.48));
    // Where the weapon met the body: on its near side, or for a blow from above on top.
    const off = b.wide * (way === LIGHT ? 0.2 : way === STAB ? 0.3 : 0.55), top = b.across === null ? Math.min(0.25, b.tall * 0.15) : 0;
    const spot = new THREE.Vector3(b.x - Math.sin(b.dir) * off, high + top, b.z - Math.cos(b.dir) * off);
    const add = (p: Partial<Piece> & Pick<Piece, 'shape' | 'life' | 'long' | 'wide'>): Piece => {
      const piece: Piece = { way, at: spot.clone(), goes: new THREE.Vector3(), falls: 0, drag: 0, age: 0, seed: Math.random(), matter, power: power ? ALL.indexOf(power) : -1, much: power ? l.power : 0, burns: MATERIALS[made].burns > 0.5, clear: share(), wait: 0, embers: 0, floats: 0, on: null, to: null, ...p };
      if (this.pieces.length >= MOST - 40) this.pieces.shift();
      this.pieces.push(piece); return piece;
    };
    // The large shape lies along the way of the weapon and is turned to the eye. A flat blow drives out over the face that it hit.
    const flat = way === BLUNT || way === LIGHT, sides = (long: number, wide: number) => {
      const normal = flat ? through.clone().multiplyScalar(through.dot(EYE) < 0 ? -1 : 1).addScaledVector(EYE, way === LIGHT ? 4 : 0.75).normalize() : EYE, a = flat ? new THREE.Vector3().crossVectors(UP, normal).normalize() : through.clone(), c = new THREE.Vector3().crossVectors(normal, a).normalize();
      // Its outer side is away from whoever swings.
      if (!flat && c.x * Math.sin(b.dir) + c.z * Math.cos(b.dir) + c.y * 0.3 > 0) c.negate();
      return { x: a.multiplyScalar(long), y: c.multiplyScalar(wide) };
    };
    const shape = (kind: number, long: number, wide: number, life: number, along = 0) => { const s = sides(long, wide); add({ shape: kind, long, wide, life, on: { id: b.id, off: new THREE.Vector3(spot.x - b.x, spot.y, spot.z - b.z).addScaledVector(through, along), ...s } }); };
    const lasts = l.last / 1000 * (last ? 1.15 : 1);
    if (look === 'splinters') shape(WINK, size * (flat ? 0.5 : 0.75), size * (flat ? 0.5 : 0.16), lasts);
    else if (look === 'edge') { if (flat) shape(DENT, size * 0.85, size * 0.85, lasts); else shape(EDGE, size * (way === STAB ? 0.9 : 0.95), size * 0.5, lasts, way === STAB ? size * 0.35 : 0); }
    else shape(SPLASH, size * (flat ? 0.85 : 0.8), size * (flat ? 0.85 : 0.75), lasts, flat ? 0 : size * 0.45);
    this.fly(b, l, look, way, mixed, through, spot, size, weight / less, add);
  }

  /** A boss takes it at `at`, on the side that the blow came to. What is thrown at one shows by itself, except arrows. */
  onBoss(fight: ReturnType<typeof fightOf>, { by, far }: { by: number; far?: boolean | undefined }, at: { x: number; y: number; z: number }, dir: number, heavy: boolean, element: Element | undefined, from: { x: number; z: number }) {
    if (spares(by)) return;
    const weapon = fight.weaponOf(by), { move = 0, turned } = fight.swings.get(by) ?? {};
    if (fight.boss && this.bits) throwOff(this.bits, { kind: fight.boss.name, x: at.x - Math.sin(dir) * 0.2, z: at.z - Math.cos(dir) * 0.2, dir, weapon, turned, ...(far && { far }) }, move, false, element ?? null, at.y, true);
    if (far && kinOf(weapon) !== 'willow_bow' && !(kinOf(weapon) === 'bloom_staff' && fight.swings.has(by))) return;
    this.show({ id: 0, by, ...at, dir, weapon, move, across: far ? 0 : acrossOf(weapon, move, turned), hard: heavy ? 1.6 : 1.25, element, wide: 0, tall: 1, among: 1, from: far ? undefined : from }, FACING);
  }

  /** The pieces that fly off. How the weapon went says where to, the material what they are, and the element what becomes of them. */
  private fly(b: Blow, l: HitNumbers, look: HitLook, way: Way, mixed: Mix, through: THREE.Vector3, spot: THREE.Vector3, size: number, many: number, add: (p: Partial<Piece> & Pick<Piece, 'shape' | 'life' | 'long' | 'wide'>) => Piece) {
    const chance = (n: number) => Math.floor(n) + Number(Math.random() < n % 1), away = new THREE.Vector3(Math.sin(b.dir), 0, Math.cos(b.dir)), much = mixed.element ? l.power : 0, of: readonly Breaking[] = mixed.item.sorts;
    for (const s of of) {
      let before: Piece | null = null;
      for (let i = 0, count = chance(l.pieces * s.part * many * (onFoes.few ? PIECES : 1)); i < count; i++) {
        const t = Math.random(), goes = new THREE.Vector3(), start = spot.clone(), any = () => Math.random() * 2 - 1;
        if (way === CUT) { goes.copy(through).addScaledVector(away, 0.25 + 0.3 * any()).add(at.set(any() * 0.28, 0.12 + 0.4 * Math.random(), any() * 0.28)); start.addScaledVector(through, (t * 1.3 - 0.75) * size * 0.8); }
        // What goes in comes out on the far side, and a little of it back along the weapon.
        else if (way === STAB) { const back = i % 4 === 3; goes.copy(away).multiplyScalar(back ? -0.55 : 1.1).add(at.set(any() * 0.32, 0.1 + 0.35 * any(), any() * 0.32)); start.addScaledVector(away, back ? -0.1 : b.wide * 0.9 * t); }
        else { const a = Math.random() * 6.283, r = 0.75 + 0.3 * Math.random(); goes.set(Math.sin(a) * r, 0.25 + 0.4 * Math.random(), Math.cos(a) * r).addScaledVector(away, b.across === null ? 0 : 0.5); start.addScaledVector(goes, 0.15 * size); }
        const fast = s.fast * l.fast * (0.45 + 0.75 * Math.random()) * Math.sqrt(size), big = (0.7 + 0.6 * Math.random()) * (0.75 + 0.25 * size) * (0.8 + 0.25 * (Number(look === 'splinters')));
        const piece = add({ shape: s.blooms && s.shape === 'spine' ? LEAF : SHREDS[s.shape], long: s.long * big, wide: s.wide * big * (s.blooms && s.shape === 'spine' ? 1.6 : 1), matter: MATERIAL_IDS.indexOf(s.of), burns: MATERIALS[s.of].burns > 0.5, life: s.life * (0.7 + 0.6 * Math.random()), at: start, goes: goes.multiplyScalar(fast), falls: s.falls, drag: s.drag, wait: look === 'splinters' ? 0 : t * l.last / 1000 * 0.45 });
        // What the element makes of the material is worked out in client/makings/mix.ts.
        if (onFoes.few) continue;
        piece.floats = clamp(s.floats * much); piece.embers = s.embers * much;
        if (before && Math.random() < s.jumps * much) piece.to = before;
        before = piece;
      }
    }
  }

  /** seconds: as the fight counts them, so it all stands still while a blow does. where: the place of an enemy, while it is there. */
  frame(seconds: number, real: number, where: (id: number) => { x: number; z: number } | undefined) {
    const { pieces } = this; this.ways.frame(real);
    if (hitLook.now === 'star' || !pieces.length) { pieces.length = 0; this.mesh.visible = false; return; }
    this.time = (this.time + seconds) % 100; this.mesh.material.uniforms.uTime!.value = this.time;
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i]!; if (p.wait > 0) { p.wait -= seconds; continue; }
      p.age += seconds; if (p.age >= p.life) { pieces.splice(i, 1); continue; }
      if (p.on) continue;
      p.goes.multiplyScalar(Math.exp(-seconds * p.drag)); const q = p.age / p.life;
      p.goes.y = mix(p.goes.y - p.falls * (1 - p.floats) * seconds, 0.7, p.floats * (1 - Math.exp(-seconds * 6)));
      p.at.addScaledVector(p.goes, seconds); if (p.at.y < 0.04) { p.at.y = 0.04; p.goes.set(p.goes.x * 0.4, Math.abs(p.goes.y) * 0.25, p.goes.z * 0.4); }
      if (p.embers && Math.random() < p.embers * seconds * 7 && pieces.length < MOST - 40) pieces.push({ ...p, shape: DOT, at: p.at.clone(), goes: new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.9 + Math.random() * 0.8, (Math.random() - 0.5) * 0.7), falls: -1, drag: 1.5, age: 0, life: 0.25 + Math.random() * 0.35 * (1 + q), long: 0.018 + Math.random() * 0.02, wide: 0, embers: 0, burns: false, to: null, seed: Math.random() });
    }
    const [aAt, aX, aY, aHow, aMore] = this.parts.map(p => p.list) as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute]; let n = 0;
    const put = (p: Piece, shape = p.shape) => { if (n >= MOST) return; aAt.setXYZ(n, at.x, at.y, at.z); aX.setXYZ(n, x.x, x.y, x.z); aY.setXYZ(n, y.x, y.y, y.z); aHow.setXYZW(n, shape, clamp(p.age / p.life), p.seed, p.way); aMore.setXYZW(n, p.matter, p.power, p.much, Number(p.burns) + 0.4 * (1 - p.clear)); n++; };
    for (const p of pieces) {
      if (p.wait > 0) continue;
      if (p.on) { const foe = where(p.on.id); if (foe) p.at.set(foe.x + p.on.off.x, p.on.off.y, foe.z + p.on.off.z); at.copy(p.at); x.copy(p.on.x); y.copy(p.on.y); put(p); continue; }
      // It points the way it flies, and is the longer the faster it is.
      const fast = p.goes.length(); x.copy(p.goes); if (fast < 0.01) x.set(0, 1, 0); x.addScaledVector(EYE, -x.dot(EYE)); if (x.lengthSq() < 1e-5) x.set(0, 1, 0); x.normalize(); y.crossVectors(EYE, x).normalize();
      const long = p.long * (p.shape === NEEDLE || p.shape === SPINE ? 0.7 + Math.min(1.1, fast * 0.13) : 1); x.multiplyScalar(long); y.multiplyScalar(p.wide || p.long); at.copy(p.at); put(p);
      if (p.to && p.to.age < p.to.life && p.to.wait <= 0 && p.age < p.life * 0.75) { x.subVectors(p.at, p.to.at).multiplyScalar(0.5); const far = x.length(); if (far > 0.05 && far < 0.75) { at.addVectors(p.at, p.to.at).multiplyScalar(0.5); y.crossVectors(EYE, x).normalize().multiplyScalar(Math.max(0.05, far * 0.4)); put(p, ARC); } }
    }
    this.mesh.count = n; this.mesh.visible = n > 0; for (const { list } of this.parts) list.needsUpdate = true;
  }
}

const all = new WeakMap<Game, HitMarks>();
/** The one that everything draws its hits with: the fight, and each boss. */
export function hitsOf(game: Game): HitMarks { let marks = all.get(game); if (!marks) all.set(game, marks = new HitMarks()); return marks; }
