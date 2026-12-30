// How an enemy shows that it is stronger or weaker for now, whoever or whatever made it so. The game shows the thorns. Two more looks and the arrows from before are there to choose from in ?test=signs.
// Stronger always goes up and stands tall, weaker always sinks and hangs, so that nobody needs the colors to tell them apart. Its face stays clear, and nothing is over its head, where its health is.
import * as THREE from 'three';
import { NOISE, linear } from '../../pack/field';
import { elementsOf } from '../../elements';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import { kindOf } from '../../../rules/features/kinds';
import { clamp } from '../../../rules/numbers';
import { ELEMENT_IDS } from '../../../rules/patchwork';
import { cover, type Fused } from '../fused';
import { Batch, PARTS } from '../ink';
import { join, part, put } from '../shapes';
import { FIGURES } from './figures';

export const SIGN_LOOKS = { thorns: 'Thorns around it', aura: 'Flames behind it', paint: 'A wave through its body', today: 'Arrows, as before' } as const;
export type SignLook = keyof typeof SIGN_LOOKS;
export const SIGN_TRIES = { mixed: 'Some of each', up: 'All stronger', down: 'All weaker', fight: 'Only from the fight' } as const;
export type SignTry = keyof typeof SIGN_TRIES;
/** What is chosen now. tries: whom the lab gives a sign, only to look at. Nothing about the fight changes with it. */
export const SIGNS: { look: SignLook; tries: SignTry } = { look: 'thorns', tries: 'fight' };

/** How much of each it shows, from 0 to 1, and for how long, in seconds. */
export interface Mood { up: number; down: number; age: number }
/** For how many more seconds each is stronger, or hits softer. */
interface Known { strong: Map<number, number>; weak: Map<number, number>; moods: Map<number, Mood> }
const all = new WeakMap<Game, Known>();
export const signsOf = (game: Game): Known => all.get(game) ?? all.set(game, { strong: new Map(), weak: new Map(), moods: new Map() }).get(game)!;
const WIND = ELEMENT_IDS.indexOf('wind');
/** From this much wind on, its attacks are clearly slower. */
const SLOW = 0.5;
/** Seconds for a sign to come and to go. */
const COMES = 0.18, GOES = 0.4;
export function moodOf(game: Game, imp: SeenImp, seconds: number): Mood {
  const known = signsOf(game), mood = known.moods.get(imp.id) ?? known.moods.set(imp.id, { up: 0, down: 0, age: 0 }).get(imp.id)!, dead = imp.state === 'dead', turn = SIGNS.tries === 'mixed' ? imp.id % 3 : -1;
  // One that is both shows that it is stronger, because that is what hurts people.
  const up = !dead && (known.strong.has(imp.id) || SIGNS.tries === 'up' || turn === 0);
  const down = !dead && !up && (known.weak.has(imp.id) || (elementsOf(game).wears.get(imp.id)?.has[WIND] ?? 0) >= SLOW || SIGNS.tries === 'down' || turn === 1);
  const to = (at: number, on: boolean) => clamp(at + (on ? seconds / COMES : -seconds / GOES));
  mood.age = up || down ? mood.age + seconds : 0; mood.up = to(mood.up, up); mood.down = to(mood.down, down);
  return mood;
}
/** How it holds itself: taller when it is stronger, and sunk into itself when it is weaker. */
export const holdOf = ({ up, down }: Mood) => (SIGNS.look === 'today' ? { wide: 1, tall: 1 } : { wide: 1 + 0.05 * up + 0.03 * down, tall: 1 + 0.08 * up - 0.09 * down });

const TONES = { up: ['#c93a1e', '#ff9a3c', '#ffe3a0'], down: ['#3f3a57', '#77708f', '#b9b3c9'] } as const;
const COMMON = /* glsl */`${NOISE}
uniform float uTime, uSeed, uUp, uDown; uniform vec4 uBody; uniform vec3 uTones[6];
float n3(vec3 p) { float z = floor(p.z), f = p.z - z; f = f*f*(3. - 2.*f); return mix(ns(p.xy + z*vec2(17.3, 9.1)), ns(p.xy + (z + 1.)*vec2(17.3, 9.1)), f); }`;
/** One sheet that stands behind it and looks at the camera, so that its own body hides the middle: flames that lick upward, or low gray smoke that sinks. uSize: half as wide as the sheet is, and how tall. */
const AURA = {
  vertex: /* glsl */`uniform vec4 uBody; uniform vec3 uSize; out vec2 vAt;
void main() { vAt = vec2(position.x*2., position.y + .5); vec2 side = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0])), back = -normalize(vec2(viewMatrix[0][2], viewMatrix[2][2]));
  vec2 at = uBody.xy + side*vAt.x*uSize.x + back*uSize.z; gl_Position = projectionMatrix*viewMatrix*vec4(at.x, uBody.w + .02 + vAt.y*uSize.y, at.y, 1.); }`,
  fragment: /* glsl */`precision highp float; in vec2 vAt; out vec4 o; uniform vec3 uSize; ${COMMON}
void main() { float x = vAt.x, y = vAt.y, wide = uSize.x*1.6, high = uSize.y*1.1; bool rises = uUp >= uDown; float in1; vec3 c;
  if (rises) {
    float lick = ns(vec2(x*wide*2.4 + uSeed, y*high*1.5 - uTime*2.3)) - .5, small = ns(vec2(x*wide*5. - uSeed, y*high*2.6 - uTime*3.4)) - .5;
    in1 = .84*pow(max(0., 1. - y), .7)*smoothstep(-.22, .34, y) - abs(x) + (lick*.95 + small*.4)*(.25 + .75*y) - (1. - uUp)*.9;
    c = in1 > .42 ? uTones[2] : in1 > .13 ? uTones[1] : uTones[0];
  } else {
    // A fire that has gone out: low, gray, and all of it sinks.
    float smoke = ns(vec2(x*wide*1.7 + uSeed, y*high*1.6 + uTime*.7)) - .5;
    in1 = .92*sqrt(max(0., 1. - y*1.12))*smoothstep(-.3, .25, y) - abs(x) + smoke*.6*(.35 + y) - (1. - uDown)*.9;
    c = in1 > .15 ? uTones[4] : uTones[3];
  }
  if (in1 < 0.) discard; o = vec4(screen(c), 1.); }`,
};
/** Its whole body takes on a tone, and a wave runs through it: a bright one climbs, a dark one sinks. */
const PAINT = {
  vertex: /* glsl */`${PARTS.place}
out vec3 vAt; void main() { vec4 w = PLACE*vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragment: /* glsl */`precision highp float; in vec3 vAt; out vec4 o; ${COMMON}
void main() { vec2 d = vAt.xz - uBody.xy; float up = (vAt.y - uBody.w)/uBody.z, around = atan(d.x, d.y); bool rises = uUp >= uDown;
  if (rises) { float l = fract(uTime*.85)*1.75 - .15 + .06*sin(around*5.) - up; o = l > 0. && l < .11 ? vec4(screen(uTones[2]), uUp) : l > 0. && l < .24 ? vec4(screen(uTones[1]), .9*uUp) : l > 0. && l < .42 ? vec4(screen(uTones[1]), .5*uUp) : vec4(screen(uTones[1]), .32*uUp); }
  else { float l = up - 1.35 + fract(uTime*.35)*1.75 + .1*sin(around*4.); o = l > 0. && l < .16 ? vec4(screen(uTones[3]), .85*uDown) : vec4(screen(uTones[4]), .58*uDown); } }`,
};
const make = ({ vertex, fragment }: typeof AURA, more: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, ...more, uniforms: {
  ...PARTS.uniform(), uTime: { value: 0 }, uSeed: { value: 0 }, uUp: { value: 0 }, uDown: { value: 0 }, uBody: { value: new THREE.Vector4() }, uSize: { value: new THREE.Vector3(1, 1, 0) }, uTones: { value: [...TONES.up, ...TONES.down].map(linear) } } });

const SHEET = new THREE.PlaneGeometry(1, 1);
/** What one enemy wears of it. */
export class Sign {
  private readonly aura = make(AURA, { side: THREE.DoubleSide }); private readonly paint = make(PAINT, { defines: { ...PARTS.define }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  private readonly behind = new THREE.Mesh(SHEET, this.aura); private readonly on: readonly Fused[];
  constructor(group: THREE.Object3D, figure: THREE.Object3D, bare: readonly THREE.Object3D[] = []) {
    const clear = new Set<THREE.Object3D>(); for (const face of bare) face.traverse(o => clear.add(o));
    this.behind.frustumCulled = false; this.behind.visible = false; group.add(this.behind); this.on = cover(figure, this.paint, p => !clear.has(p));
    for (const c of this.on) c.renderOrder = 1.95;
  }
  frame(imp: SeenImp, mood: Mood, high: number, now: number) {
    const shows = mood.up > 0.01 || mood.down > 0.01, { look } = SIGNS;
    this.behind.visible = shows && look === 'aura';
    for (const c of this.on) c.on = shows && look === 'paint';
    if (!shows || (look !== 'aura' && look !== 'paint')) return;
    const u = (look === 'aura' ? this.aura : this.paint).uniforms;
    u.uTime!.value = now / 1000 % 600; u.uSeed!.value = imp.id % 7 * 3.1; u.uUp!.value = mood.up; u.uDown!.value = mood.down;
    const { wide, tall } = FIGURES[imp.kind], k = kindOf(imp).power?.size ?? 1;
    u.uBody!.value.set(imp.x, imp.z, tall * k, high); u.uSize!.value.set(wide * k + 0.45, tall * k * (mood.up >= mood.down ? 1 : 0.85) + (mood.up >= mood.down ? 0.5 : 0.1), wide * k * 0.7);
  }
  dispose() { this.aura.dispose(); this.paint.dispose(); }
}

/** Something that grows out of the ground and bends toward +z. round: how thick it is on its way up, bends: how far it goes over, flat: how thin it is from front to back. Its upper part has a color of its own. */
const grown = (tall: number, round: (q: number) => number, bends: (q: number) => [y: number, z: number], flat: number, low: number, tip: number) => join([[0, 0.55, low], [0.55, 1, tip]].map(([from, to, color]) => {
  const shape = new THREE.CylinderGeometry(1, 1, 1, 9, 8, true), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const q = from! + (p.getY(i) + 0.5) * (to! - from!), r = Math.max(0.003, round(q)), [y, z] = bends(q), [y1, z1] = bends(q + 0.01), long = Math.hypot(y1 - y, z1 - z) || 1, front = p.getZ(i) * r * flat;
    p.setXYZ(i, p.getX(i) * r, y * tall - front * (z1 - z) / long, z * tall + front * (y1 - y) / long);
  }
  shape.computeVertexNormals();
  return part(shape, color!);
}));
const thornShape = () => grown(0.8, q => 0.125 * (1 - q) ** 0.75, q => [q, 0.45 * q * q], 1, 0xc9481f, 0xffb84f);
/** A broad leaf that has wilted: it still comes up a little, and then hangs over to the ground. */
const limpShape = () => grown(0.62, q => 0.03 + 0.15 * Math.sin(Math.min(1, q * 1.05) * Math.PI) ** 0.8 * (q > 0.25 ? 1 : 0.3 + 2.8 * q), q => [Math.sin(q ** 0.8 * Math.PI) * 0.5 + 0.03, q * 0.95], 0.22, 0x4d4766, 0x7f789a);
/** An arrow that points up, thick enough to be seen from every side. */
const arrowShape = () => join([-1, 1].map(s => part(put(new THREE.CapsuleGeometry(0.036, 0.13, 3, 8), [s * 0.052, 0, 0], [0, 0, s * 0.78]), 0xff9a3c)));
const MANY = 6;

/** The two looks that stand around an enemy and not on it. */
export function signScene(game: Game) {
  const group = new THREE.Group(), thorn = new Batch(thornShape(), true), limp = new Batch(limpShape(), true), arrow = new Batch(arrowShape(), true);
  group.add(thorn.group, limp.group, arrow.group);
  const at = (x: number, y: number, z: number, turn: number, size: number, high = size) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(Math.max(0.001, size), Math.max(0.001, high), Math.max(0.001, size)));
  return {
    group,
    clear() { const k = signsOf(game); k.strong.clear(); k.weak.clear(); k.moods.clear(); },
    frame(seconds: number) {
      const ups: THREE.Matrix4[] = [], downs: THREE.Matrix4[] = [], arrows: THREE.Matrix4[] = [], { moods, strong, weak } = signsOf(game), { imps } = fightOf(game);
      for (const left of [strong, weak]) for (const [id, s] of left) if (s > seconds) left.set(id, s - seconds); else left.delete(id);
      for (const [id, mood] of moods) {
        const o = imps.get(id);
        if (!o) { moods.delete(id); continue; }
        const { wide, tall } = FIGURES[o.kind], k = kindOf(o).power?.size ?? 1, show = Math.max(mood.up, mood.down);
        if (show < 0.01) continue;
        if (SIGNS.look === 'thorns') for (let i = 0; i < MANY; i++) {
          // They come out one after the other, and then the ring breathes slowly.
          const a = (i + 0.5) / MANY * Math.PI * 2 + Math.PI / 4, r = wide * k * 0.85 + 0.1, up = mood.up > mood.down, out = clamp(show * 1.6 - i / MANY * 0.6), beat = 1 + (up ? 0.1 * Math.sin(mood.age * 5 + i * 2.4) : 0.05 * Math.sin(mood.age * 1.6 + i)), /* Large as it begins, and then small enough that several enemies in a heap can still be told apart. */ size = (0.35 + 0.65 * tall * k) * (1 - 0.35 * clamp((mood.age - 0.7) / 0.5)) * /* Lower in front, so that its face stays free. */ (i === 0 || i === MANY - 1 ? 0.7 : i % 2 ? 0.85 : 1);
          (up ? ups : downs).push(at(o.x + Math.sin(a) * r, 0, o.z + Math.cos(a) * r, a, size * Math.min(1, out * 1.5), size * out * beat));
        }
        if (SIGNS.look === 'today' && mood.up > 0) for (let i = 0; i < 3; i++) {
          const q = (mood.age * 0.85 + i / 3) % 1, a = i / 3 * Math.PI * 2 + 0.5, r = wide * k + 0.14, size = (i ? 1.25 * clamp((1.3 - mood.age) / 0.3) : 0.95) * mood.up * Math.min(1, Math.sin(q * Math.PI) * 2.2);
          for (const more of [0, 0.13]) arrows.push(at(o.x + Math.sin(a) * r, (0.15 + q * tall * 0.85) * k + more, o.z + Math.cos(a) * r, 0, size));
        }
      }
      thorn.place(ups); limp.place(downs); arrow.place(arrows);
    },
  };
}

/** What the game shows. */
const USUAL: SignLook = 'thorns';
/** "paint,mixed" for the address, or nothing while all is as in the game. */
export const signText = () => (SIGNS.look === USUAL && SIGNS.tries === 'fight' ? '' : `${SIGNS.look},${SIGNS.tries}`);
export function readSigns(text: string | null) {
  const [look = '', tries = ''] = (text ?? '').split(',');
  if (Object.hasOwn(SIGN_LOOKS, look)) SIGNS.look = look as SignLook;
  if (Object.hasOwn(SIGN_TRIES, tries)) SIGNS.tries = tries as SignTry;
}
