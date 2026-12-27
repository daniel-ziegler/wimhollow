// What shows where a blow lands on a small enemy, in several looks. The game has `star`, which combat.ts draws, and ?test=feel lets you switch between all of them.
// Every number of the looks is in HIT_LOOKS, and each of them is a slider there. All marks are flat shapes with an ink line, drawn at once by one shader.
import * as THREE from 'three';
import { kinOf, moveIn, WEAPONS, type WeaponName } from '../../../rules/features/combat';
import { clamp } from '../../../rules/numbers';
import type { Knob } from '../../tune';
import { LOOK, type Element } from '../../pack/look';
import { COLORS } from '../palette';
import { BlowSparks } from './blow-sparks';
import type { acrossOf } from './hit-marks';

export type HitLook = 'star' | 'cut' | 'pop' | 'petals' | 'body';
/** size: how big the mark is, in tiles from its middle. last: milliseconds. finish: how much bigger the last blow of a combo is. heavy: how much of a heavy blow's weight shows. pieces: rays, petals or lines in it. sparks: slivers that fly off. squeeze: how far the enemy is pressed together along the blow. white: how long all of it is white, in milliseconds. crowd: how much smaller each mark gets when one swing hits many. */
export interface HitNumbers { size: number; last: number; finish: number; heavy: number; pieces: number; sparks: number; squeeze: number; white: number; crowd: number }
export const HIT_LOOKS: Record<HitLook, HitNumbers> = {
  star: { size: 1, last: 180, finish: 1, heavy: 0.6, pieces: 0, sparks: 0, squeeze: 0, white: 0, crowd: 0 },
  cut: { size: 0.84, last: 210, finish: 1.3, heavy: 0.4, pieces: 5, sparks: 3, squeeze: 0.14, white: 0, crowd: 0.06 },
  pop: { size: 0.74, last: 210, finish: 1.35, heavy: 0.4, pieces: 9, sparks: 0, squeeze: 0.18, white: 0, crowd: 0.08 },
  petals: { size: 0.85, last: 340, finish: 1.3, heavy: 0.4, pieces: 7, sparks: 0, squeeze: 0.1, white: 0, crowd: 0.08 },
  body: { size: 0.8, last: 170, finish: 1.3, heavy: 0.4, pieces: 3, sparks: 0, squeeze: 0.34, white: 90, crowd: 0.04 },
};
export const HIT_NAMES: Record<HitLook, string> = { cut: 'Clean cut', pop: 'Comic pop', petals: 'Petal burst', body: 'Body blow', star: 'Star (today)' };
/** The look that is drawn now. Only ?test=feel changes it. */
export const hitLook: { now: HitLook } = { now: 'star' };

const WORDS: Record<keyof HitNumbers, readonly [name: string, min: number, max: number, step: number]> = {
  size: ['Size', 0.2, 2, 0.01], last: ['How long it stays', 60, 700, 5], finish: ['Bigger on the last hit', 1, 2.5, 0.05], heavy: ['Bigger for heavy blows', 0, 2, 0.05], pieces: ['Number of pieces', 0, 12, 1],
  sparks: ['Sparks', 0, 14, 1], squeeze: ['Enemy gets squeezed', 0, 0.6, 0.01], white: ['Enemy stays white', 0, 250, 5], crowd: ['Smaller in a crowd', 0, 0.25, 0.01],
};
const OWN = structuredClone(HIT_LOOKS);
/** What does nothing in a look has no slider. */
const without: Partial<Record<HitLook, readonly (keyof HitNumbers)[]>> = { star: ['finish', 'pieces', 'sparks', 'white', 'squeeze', 'crowd'] };
export const hitKnobs = (look: HitLook = hitLook.now): readonly Omit<Knob, 'item'>[] => (Object.keys(WORDS) as (keyof HitNumbers)[]).filter(key => !without[look]?.includes(key)).map(key => {
  const [name, min, max, step] = WORDS[key];
  return { part: `Hit effect: ${HIT_NAMES[look]}`, key, name, min, max, step, was: OWN[look][key], get: () => HIT_LOOKS[look][key], set: value => { HIT_LOOKS[look][key] = value; } };
});

/** What a blow does to a body: it cuts along, goes in, hits flat, or is only light. */
type Way = 0 | 1 | 2 | 3;
const CUT = 0, STAB = 1, BLUNT = 2, LIGHT = 3;
export function wayOf(weapon: WeaponName, across: ReturnType<typeof acrossOf>): Way {
  const kin = kinOf(weapon);
  return kin === 'bloom_staff' ? LIGHT : kin === 'fists' || kin === 'acorn_maul' || weapon === 'storm_staff' ? BLUNT : across === 0 ? STAB : CUT;
}
const DRAWN: readonly Exclude<HitLook, 'star'>[] = ['cut', 'pop', 'petals', 'body'];

type Three = readonly [edge: THREE.Color, middle: THREE.Color, bright: THREE.Color];
const three = (a: THREE.ColorRepresentation, b: THREE.ColorRepresentation, c: THREE.ColorRepresentation): Three => [new THREE.Color(a), new THREE.Color(b), new THREE.Color(c)];
const { golds, corals } = COLORS, WHITE = 0xfffdf4;
const PLAIN: Record<Exclude<HitLook, 'star'>, Three> = { cut: three(golds[1], golds[2], WHITE), pop: three(corals[2], golds[1], golds[3]), petals: three(0x8b78d8, 0xb9aef0, WHITE), body: three(golds[2], golds[3], WHITE) };
/** Light from a staff is always the green of life. */
const colorsOf = (look: Exclude<HitLook, 'star'>, way: Way, e: Element | undefined): Three => { const own = e ?? (way === LIGHT ? 'life' : null); return own ? three(LOOK[own].middle, LOOK[own].bright, LOOK[own].core) : PLAIN[look]; };

const MOST = 24, ROOM = 1.7;
const VERTEX = `in vec4 aHow; in vec3 aEdge, aMid, aBright; out vec2 vP; flat out vec4 vHow; flat out vec3 vEdge, vMid, vBright;
void main() { vP = position.xy*${ROOM.toFixed(1)}; vHow = aHow; vEdge = aEdge; vMid = aMid; vBright = aBright; gl_Position = projectionMatrix*viewMatrix*instanceMatrix*vec4(position.xy*${ROOM.toFixed(1)}, 0., 1.); }`;
// p: x goes along the blow. D: how far inside a shape, H: 0 at its edge to 1 at its bright middle. Nothing fades out: shapes get thin and close.
const FRAGMENT = `in vec2 vP; flat in vec4 vHow; flat in vec3 vEdge, vMid, vBright; out vec4 o; uniform vec3 uInk;
float D, H;
void add(float d, float h) { if (d > D) { D = d; H = h; } }
float out3(float t) { t = 1. - clamp(t, 0., 1.); return 1. - t*t*t; }
float ease(float t) { return smoothstep(0., 1., t); }
float h1(float n) { return fract(sin(n*91.7 + 3.1)*4375.85); }
vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c*p.x + s*p.y, c*p.y - s*p.x); }
// A streak from a to b along x, thin at its tail and full near its head.
void streak(vec2 p, float a, float b, float w) { float n = max(b - a, .001), u = clamp((p.x - a)/n, 0., 1.), f = w*pow(u, 1.1)*pow(1. - u, .75)*2.45, over = max(a - p.x, p.x - b); float d = over > 0. ? -length(vec2(over, p.y)) : f - abs(p.y); add(d, d/max(f, .004)*1.25); }
void petal(vec2 p, float n, float w) { float u = clamp(p.x/n + .5, 0., 1.), f = w*sin(3.1416*pow(u, .8)), over = abs(p.x) - n*.5; float d = over > 0. ? -length(vec2(over, p.y)) : (f - abs(p.y))*.9; add(d, p.y > 0. ? .9 : .4); }
void hoop(vec2 p, vec2 r, float w) { float k = length(p/r), d = w - abs(k - 1.)*k/max(length(p/(r*r)), .01); add(d, d/max(w, .01)); }
void glint(vec2 p, float r) { p = abs(p)/max(r, .001); float s = 1. - sqrt(p.x) - sqrt(p.y); add(s*r*.5, s*2.2); }
void main() {
  vec2 p = vP; float look = floor(vHow.x/4. + .01), way = vHow.x - look*4., q = vHow.y, seed = vHow.z, n = vHow.w, go = out3(.3 + q/.4), left = 1. - ease((q - .3)/.7); D = -9.; H = 0.;
  if (look < .5) { // Clean cut
    if (way < .5) { vec2 c = p; c.y += .2*(c.x*c.x - .35); streak(c, mix(-1.4, 1.15, ease((q - .3)/.7)), mix(-.9, 1.4, go), .15*(.35 + .65*left)); }
    else if (way < 1.5) { hoop(p + vec2(.1, 0.), vec2(.11, .4)*(.4 + .75*go), .05*left); streak(vec2(-p.x, p.y), mix(-1.45, .2, ease((q - .3)/.7)), .75, .14*(.3 + .7*left)); }
    else if (way < 2.5) {
      hoop(p, vec2(.34, .8)*(.4 + .7*go), .12*left);
      float k = max(n, 1.); for (float i = 0.; i < 12.; i++) { if (i >= n) break; float a = (i - (k - 1.)*.5)*2.3/k; vec2 c = turned(p, a); float r = .35 + .5*go; streak(vec2(-c.x + 2.*r, c.y), r - .12, mix(r + .12, r + .5, left), .095*left); }
    } else { glint(turned(p, .5*q), 1.25*(.4 + .6*go)*left); hoop(p, vec2(.75*(.35 + .75*go)), .055*left); }
  } else if (look < 1.5) { // Comic pop
    vec2 s = way < .5 ? vec2(1.25, .62) : way < 1.5 ? vec2(1.2, .5) : way < 2.5 ? vec2(.92, 1.08) : vec2(.95), c = p/s; c.x -= way < 1.5 ? .12 : 0.;
    float a = atan(c.y, c.x), r = length(c), t = a/6.2832*n + seed, cell = floor(t), saw = abs(fract(t) - .5)*2., tall = .55 + .45*h1(mod(cell, max(n, 1.)) + floor(seed*10.));
    float grow = .5 + .6*go, R = way > 2.5 ? grow*(.72 + .16*cos(a*max(n - 2., 3.))) : grow*(.52 + .56*(1. - saw)*tall*(.8 + .3*cos(a)));
    // It opens from behind, so that its shards seem to fly on.
    float hole = length(c - vec2(-.16*(1. - q), 0.)) - 1.25*ease((q - .28)/.72), wide = min(s.x, s.y); float d = min((R - r)*.62, q > .28 ? hole : 9.)*wide; add(d, min((R - r)/max(R, .01)*1.35, q > .28 ? .35 + hole*1.2 : 9.));
  } else if (look < 2.5) { // Petal burst
    float far = way < .5 ? 2.3 : way < 1.5 ? 1.8 : 5.4, k = max(n, 1.);
    for (float i = 0.; i < 12.; i++) { if (i >= n) break; float e = h1(i + seed*20.), a = (i + .5 - k*.5)/k*far + (e - .5)*.25, r = (.25 + (way < 2. ? 1.15 : .8)*out3(q*1.1)*(.45 + .75*h1(i*3. + seed*7.))); vec2 c = turned(p, a + (way > 2.5 ? q*1.6 : 0.)); c.x -= r; c = turned(c, (e - .5)*3.*q); float big = (.35 + .65*out3(q/.18))*(1. - ease((q - .45)/.55)); petal(c, .52*big, .15*big); }
    float f = 1. - ease(q/.42); if (f > .4) { if (way < .5) streak(p, -.75, .85, .17*f); else if (way < 1.5) streak(vec2(-p.x, p.y), -.9, .5, .13*f); else add(.36*f*(1.2 - .4*f) - length(p*vec2(1.25, 1.)), 1.); }
  } else { // Body blow
    vec2 c = p; float k = max(n, 1.), fan = way < .5 ? .12 : way < 1.5 ? .05 : .5;
    // Lines that shoot out on the far side.
    for (float i = 0.; i < 12.; i++) { if (i >= n) break; float at = i - (k - 1.)*.5, mid = 1. - .4*abs(at)/k; vec2 l = turned(p - vec2(0., at*(way < 2. ? .24 : .16)), at*fan); streak(l, mix(.35, 1.5*mid, ease((q - .15)/.85)), mix(.6, 1.65*mid, go), .085*(.4 + .6*left)); }
    // And a short bright edge where it went in, but only for a flat blow.
    if (way > 1.5 && way < 2.5) { vec2 e = vec2(c.x + .3 - .9*c.y*c.y, c.y); float n1 = .62, over = abs(c.y) - n1; add(over > 0. ? -length(vec2(over, e.x)) : .13*left*(1. - c.y*c.y/n1/n1) - abs(e.x), 1.); } else if (way > 2.5) glint(p, .95*left);
  }
  float w = fwidth(vP.x) , ink = (1.5*w + .012)*(1. - ease((q - .7)/.3)), a = smoothstep(-ink - w, -ink, D); if (a <= 0. || q >= 1.) discard;
  vec3 c = H > .62 ? vBright : H > .3 ? vMid : vEdge; c = mix(uInk, c, smoothstep(-w*.5, w*.5, D)); o = linearToOutputTexel(vec4(c, a));
}`;

/** off: where it is from the middle of the enemy, which it goes along with when that is pushed away. */
interface Mark { at: number; last: number; id: number; off: THREE.Vector3 }
const right = new THREE.Vector3(), up = new THREE.Vector3(), to = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
export interface Blow { id: number; x: number; z: number; dir: number; weapon: WeaponName; move: number; across: ReturnType<typeof acrossOf>; /** 1 for most, up to about 2. */ hard: number; element: Element | undefined; /** The enemy's own size, as in FIGURES. */ wide: number; tall: number; /** How many the same swing hit. */ among: number }

export class HitMarks {
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly marks: Mark[] = Array.from({ length: MOST }, () => ({ at: -1e9, last: 1, id: 0, off: new THREE.Vector3() }));
  private readonly how = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly colors = (['aEdge', 'aMid', 'aBright'] as const).map(name => ({ name, list: new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3) }));
  private next = 0;
  constructor(private readonly sparks: BlowSparks) {
    const shape = new THREE.PlaneGeometry(2, 2); shape.setAttribute('aHow', this.how); for (const { name, list } of this.colors) shape.setAttribute(name, list);
    this.how.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthTest: false, depthWrite: false, uniforms: { uInk: { value: new THREE.Color(0x1d1830) } }, vertexShader: VERTEX, fragmentShader: FRAGMENT }), MOST);
    this.mesh.renderOrder = 4; // under health and damage numbers
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  show(b: Blow, facing: THREE.Quaternion, now: number) {
    const look = hitLook.now; if (look === 'star') return;
    const l = HIT_LOOKS[look], way = wayOf(b.weapon, b.across), last = b.move === WEAPONS[b.weapon].moves.length - 1 && moveIn(b.weapon, b.move).stagger >= 9;
    const size = l.size * (way === BLUNT ? 0.82 : way === LIGHT ? 0.75 : 1) * (1 + (b.hard - 1) * l.heavy) * (last ? l.finish : 1) / (1 + l.crowd * (b.among - 1));
    right.set(1, 0, 0).applyQuaternion(facing); up.set(0, 1, 0).applyQuaternion(facing);
    // A cut to the side runs a little downhill, as an arm does.
    if (b.across === null) to.set(0, -1, 0); else if (b.across) to.set(Math.cos(b.dir) * b.across, -0.25, -Math.sin(b.dir) * b.across); else to.set(Math.sin(b.dir), 0, Math.cos(b.dir));
    // On the side of the body that the blow came to, at the height of its middle.
    const i = this.next++ % MOST, off = b.wide * (way === LIGHT || way === STAB ? 0.1 : 0.35), y = Math.min(1.15, Math.max(0.5, b.tall * 0.48)), colors = colorsOf(look, way, b.element);
    // The mark's own upper side is away from whoever struck, as the arc of their swing is.
    const turn = facing.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.atan2(to.dot(up), to.dot(right)))), at = new THREE.Vector3(b.x - Math.sin(b.dir) * off, y, b.z - Math.cos(b.dir) * off), over = new THREE.Vector3(0, 1, 0).applyQuaternion(turn);
    this.marks[i] = { at: now, last: l.last * (last ? 1.15 : 1), id: b.id, off: new THREE.Vector3(at.x - b.x, y, at.z - b.z) };
    this.mesh.setMatrixAt(i, new THREE.Matrix4().compose(at, turn, new THREE.Vector3(size, (Math.sin(b.dir) * over.x + Math.cos(b.dir) * over.z < 0 ? -1 : 1) * size, size))); this.mesh.instanceMatrix.needsUpdate = true;
    this.how.setXYZW(i, DRAWN.indexOf(look) * 4 + way, 0, Math.random(), Math.round(l.pieces));
    this.colors.forEach(({ list }, k) => { const c = colors[k]!; list.setXYZ(i, c.r, c.g, c.b); list.needsUpdate = true; });
    if (l.sparks) this.sparks.throw(at.x, y, at.z, b.dir + (b.across ?? 0) * 0.9, Math.round(l.sparks * (last ? 1.6 : 1)), 0.9 * Math.sqrt(size), [colors[2], colors[2], colors[1], colors[0]], 0);
  }
  /** where: the place of an enemy, while it is there. */
  frame(now: number, where: (id: number) => { x: number; z: number } | undefined) {
    let any = false;
    this.marks.forEach(({ at, last, id, off }, i) => {
      const q = clamp((now - at) / last), on = q < 1 ? where(id) : undefined; this.how.setY(i, q); any ||= q < 1;
      if (on) this.mesh.instanceMatrix.array.set([on.x + off.x, off.y, on.z + off.z], i * 16 + 12);
    });
    this.mesh.visible = any; this.how.needsUpdate = this.mesh.instanceMatrix.needsUpdate = any;
  }
}
