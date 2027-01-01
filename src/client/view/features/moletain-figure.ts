// How the Moletain looks and moves: a stout mole with a star for a nose, huge pale hands, and a small snowy mountain on its back. From the concept art.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { DIG, isUnder, MOLETAIN, type Dig } from '../../../rules/features/kinds/moletain';
import { reactsFor, whiteAt } from './reacts';
import type { SeenImp } from '../../fight';
import { even, petal, spot, type Egg } from '../face';
import { COLORS } from '../palette';
import { ball, Beast, faceOn, hump, join, O, past, strokeOf, TAU, type Mood, type P } from './beast';
import { Model, tube } from '../model';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';

const FUR = 0x725576, PALM = 0xeab6a6, CLAW = 0xf8edda, STAR = 0xee8a8c, SNOUT = 0xdfa596, BLUSH = 0xe07f90, SOIL = [0x8a5f48, 0x74503f, 0xa07355] as const;
export const ROCK = [0x8d96ab, 0xa2a5b4, 0x737d99] as const, SNOW = 0xf4f8fb;
const HEAD: Egg = { at: O, size: [0.4, 0.34, 0.36] };

/** A small mountain, all in flat faces. It is cut off below, where its back is. */
export function mountain(rows: readonly (readonly [r: number, y: number])[], seed: number, sides = 9, grown = 0) {
  const at: number[] = [], uneven = (i: number, k: number) => { const v = Math.sin(i * 12.99 + k * 78.2 + seed) * 43758.5; return v - Math.floor(v); };
  const point = (row: number, i: number): P => { const [r, y] = rows[row]!, k = i % sides, a = (k + (row % 2) * 0.5) / sides * TAU, far = r * (0.86 + 0.28 * uneven(k, row)) + (r ? grown : 0); return [Math.sin(a) * far, y + (r ? (uneven(k, row + 9) - 0.5) * 0.13 : 0) + grown * 0.5, Math.cos(a) * far * 0.92]; };
  for (let row = 0; row + 1 < rows.length; row++) for (let i = 0; i < sides; i++) {
    const shift = row % 2, a = point(row, i), b = point(row, i + 1), c = point(row + 1, i + shift), d = point(row + 1, i + shift + 1);
    if (shift) at.push(...a, ...b, ...c, ...b, ...d, ...c); else at.push(...a, ...b, ...c, ...b, ...point(row + 1, i + 1), ...c);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
const ROWS = [[0.74, 0], [0.66, 0.34], [0.5, 0.68], [0.3, 1.02], [0.13, 1.3], [0, 1.42]] as const;

function face(mood: Mood) {
  const parts = faceOn(HEAD, mood, { apart: 0.185, eyes: 0.07, w: 0.056, h: 0.064, brow: 0xd9b3bd, blush: BLUSH, cheek: [0.27, -0.045, 0.058] });
  for (const k of [-1, 1]) parts.push(mood === 'ouch' ? spot(0x5a1f48, [0, -0.2, 0.315], [0.045, 0.035, 0.014]) : strokeOf([[k * 0.01, -0.205, 0.305], [k * 0.06, -0.222, 0.285], [k * 0.115, -0.195, 0.262]], 0.011));
  return join(parts);
}
function shapes() {
  const mount = new Model();
  mount.add(mountain(ROWS, 3), ROCK[0]);
  // Snow lies on the top and runs down in the folds.
  mount.add(mountain([[0.38, 0.9], [0.3, 1.02], [0.13, 1.3], [0, 1.42]].map(([r, y]) => [r!, y! + 0.012] as const), 3 + 78.2 * 2, 9, 0.03), SNOW);
  for (const [a, y, r] of [[0.7, 0.5, 0.6], [-1.3, 0.62, 0.53], [2.4, 0.42, 0.63]] as const) mount.add(ball(9, 6), SNOW, [Math.sin(a) * r, y, Math.cos(a) * r * 0.92], [0, a, 0], [0.17, 0.05, 0.1]);
  for (const [a, y, r, s] of [[1.6, 0.16, 0.76, 0.17], [-0.8, 0.1, 0.76, 0.2], [3.4, 0.14, 0.72, 0.19], [-2.2, 0.12, 0.78, 0.16]] as const) mount.add(new THREE.DodecahedronGeometry(1, 0), ROCK[r > 0.75 ? 2 : 1], [Math.sin(a) * r, y, Math.cos(a) * r * 0.92], [a, a * 2, 0], s);
  // A spruce, and a flag from someone who climbed it.
  mount.in([0.47, 0.72, 0.12], [0, 0, -0.1], () => { mount.add(new THREE.CylinderGeometry(0.022, 0.03, 0.14, 6), 0x7a5240, [0, 0.05, 0]); for (const [y, r, h] of [[0.18, 0.135, 0.2], [0.3, 0.105, 0.18], [0.41, 0.07, 0.16]] as const) mount.add(new THREE.ConeGeometry(r, h, 9), 0x3d7a66, [0, y, 0]); mount.add(new THREE.ConeGeometry(0.036, 0.08, 9), SNOW, [0, 0.47, 0]); });
  mount.add(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 6), COLORS.woods[2], [0, 1.58, 0]);
  const flag = new Model(); flag.add(new THREE.CylinderGeometry(0.105, 0.105, 0.022, 3), COLORS.corals[2], [0.055, 0, 0], [Math.PI / 2, 0, -Math.PI / 2], [0.85, 1, 1.35]);
  const body = new Model();
  body.add(ball(28, 20), FUR, [0, 0.42, 0.02], O, [0.72, 0.52, 0.66]); even(body.parts[0]!, 0.35);
  const head = new Model();
  head.add(ball(28, 20), FUR, O, O, HEAD.size); even(head.parts[0]!, 0.65);
  head.add(tube([[0, -0.03, 0.2], [0, -0.06, 0.37], [0, -0.075, 0.47]], t => 0.18 - 0.09 * t, 10, 18), SNOUT); even(head.parts[1]!, 0.7);
  for (const k of [-1, 1]) head.mark(ball(10, 7), 0xd9b3bd, [k * 0.17, 0.2, 0.27], [0, 0, k * 0.3], [0.046, 0.022, 0.018]);
  const star = new Model();
  for (let i = 0; i < 11; i++) { const a = (i + 0.5) / 11 * TAU; star.add(petal(8, 6), STAR, O, [0.32, 0, 0], [0.04, 0.17, 0.034]); star.parts.at(-1)!.rotateZ(a); const out = star.parts.at(-1)!.getAttribute('aOut'), v = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1); for (let j = 0; j < out.count; j++) { v.fromBufferAttribute(out, j).applyAxisAngle(z, a); out.setXYZ(j, v.x, v.y, v.z); } }
  star.add(ball(14, 10), STAR, [0, 0, 0.02], O, [0.075, 0.07, 0.045]); for (const k of [-1, 1]) star.spot(0x9c4358, [k * 0.027, 0.008, 0.06], [0.012, 0.017, 0.008]);
  const arm = (k: number) => {
    const s = new Model(); s.add(tube([[-k * 0.1, 0, 0], [k * 0.14, 0.02, 0.18], [k * 0.13, -0.1, 0.42]], t => 0.19 - 0.055 * t, 12, 14), FUR);
    s.add(ball(18, 12), PALM, [k * 0.13, -0.14, 0.56], O, [0.2, 0.085, 0.2]);
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.33; s.add(new THREE.ConeGeometry(0.042, 0.23, 8), CLAW, [k * 0.13 + Math.sin(a) * 0.255, -0.145, 0.56 + Math.cos(a) * 0.25], [Math.PI / 2 + 0.18, a, 0]); }
    return join(s.parts);
  };
  // The ground that it breaks is in crags.ts.
  const clod = new Model(); clod.add(new THREE.IcosahedronGeometry(0.1, 0), SOIL[1]);
  return { mount: join(mount.parts), flag: join(flag.parts), body: join(body.parts), head: join(head.parts), star: join(star.parts), arms: [-1, 1].map(arm), clod: join(clod.parts), faces: { calm: face('calm'), cross: face('cross'), ouch: face('ouch') } };
}
export type MoleShapes = ReturnType<typeof shapes>;
let made: MoleShapes | null = null;
const SIZE = 1.12;
/** How far down the mountain is while it digs. Only the flag on its peak looks out of the hump of turf, see crags.ts. */
const DEEP = 0.94, CLODS = 7;
/** So long it takes to fall over once it is beaten, in milliseconds. */
const FALLS = 400;

export class MoletainFigure extends Beast {
  private readonly all; private readonly mount; private readonly flag; private readonly beast; private readonly head; private readonly star; private readonly arms; private readonly faces; private readonly clods;
  private dug = 0; private pushed = 0;

  /** The new version has other shapes and numbers, see grumpeak-figure.ts. */
  constructor(s: MoleShapes = made ??= shapes(), private readonly numbers: () => Dig = () => DIG) {
    super();
    this.all = this.joint(this.group); this.beast = this.joint(this.all); this.add(s.body, this.beast);
    this.mount = this.joint(this.all, [0, 0, -0.2]); this.add(s.mount, this.mount); this.flag = this.add(s.flag, this.mount, [0.01, 1.7, 0]);
    this.head = this.joint(this.beast, [0, 0.52, 0.58]); this.add(s.head, this.head);
    this.star = this.add(s.star, this.head, [0, -0.08, 0.52]);
    this.faces = { calm: this.add(s.faces.calm, this.head), cross: this.add(s.faces.cross, this.head), ouch: this.add(s.faces.ouch, this.head) };
    this.arms = s.arms.map((shape, i) => this.add(shape, this.beast, [i ? 0.54 : -0.54, 0.3, 0.3]));
    this.clods = Array.from({ length: CLODS }, () => this.add(s.clod, this.group));
  }

  /** Where its step on the ladder shows. */
  get spots(): Spots[] {
    const { flash, head } = this;
    return [{ own: { mount: this.mount, head: this.head, arms: this.arms }, flash, size: 1.5, head: { on: head, at: [0, 0.27, -0.03], wide: 0.23 }, brow: { on: head, at: [0.185, 0.12, 0.32], turn: 0.5 }, neck: { on: head, at: [0, -0.02, -0.14], wide: 0.38, tip: 1.3 }, back: { on: head, at: [0, 0.16, -0.24], wide: 0.34 },
      hands: this.arms.map((on, i) => ({ on, at: [i ? 0.13 : -0.13, -0.13, 0.74], way: [0, 0.1, 1] })) }];
  }
  get core(): Core { return { on: this.beast, at: [0, 0.45, 0.05], wide: 0.76 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, D = this.numbers(), time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsFor(imp), under = isUnder(state), breath = Math.sin(time * 2.4);
    /** out: 0 with only the peak above the ground, 1 when all of it is out. lift: how far both arms are raised. */
    let out = under ? 0 : 1, lift = 0, pitch = -0.06, roll = 0, nod = breath * 0.03, look = 0, size = 1, hot = 0, squash = 1 + breath * 0.012, mood: keyof MoletainFigure['faces'] = 'calm', wiggle = 0.06, throws = 0;
    switch (state) {
      case 'idle': roll = Math.sin(time * 1.3) * 0.015; break;
      case 'chase': { const go = clamp(imp.speed / 2); this.pushed += imp.speed * seconds; roll = Math.sin(this.pushed * 7) * 0.09 * go; pitch = 0.12 * go; out = 0.05 + 0.05 * Math.sin(this.pushed * 9) * go; throws = go; break; }
      // It shakes under the ground before it charges, and then only its peak comes at you.
      case 'crouch': { const q = clamp(t / (D.charge?.warns ?? 1)); roll = Math.sin(t * 0.05) * (0.04 + 0.05 * q); out = 0.1 + 0.16 * q; throws = 0.4 + 0.6 * q; break; }
      case 'spring': pitch = 0.3; out = 0.16; roll = Math.sin(t * 0.05) * 0.1; throws = 1; break;
      case 'emerge': { const q = clamp(t / D.emerges); out = past(q); lift = 0.7 * hump(q); nod = -0.3 * hump(q); throws = 1 - q; break; }
      // Up on its back legs with both hands in the air, higher and higher.
      case 'wind': { const q = clamp(t / D.raises), e = out3(clamp(q * 1.35)); lift = 1.75 * e + (q > 0.7 ? Math.sin(t * 0.08) * 0.04 : 0); pitch = -0.06 - 0.36 * e; nod = -0.15 * e; out = 1 + 0.14 * e; mood = 'cross'; hot = q > 0.7 ? 0.28 : 0; break; }
      case 'slap': { const q = clamp(t / D.slaps), e = out3(clamp(q * 4)); lift = mix(1.75, -0.12, e); pitch = mix(-0.42, 0.24, e) * (1 - smooth(clamp((q - 0.6) / 0.4))); out = mix(1.14, 0.94, e); squash = 1 - 0.2 * hump(q * 1.3); mood = 'cross'; throws = 1 - q; break; }
      case 'tired': { const e = clamp(t / 300); nod = 0.08 * e + Math.sin(time * 6) * 0.045; pitch = 0.02; squash = 1 + Math.sin(time * 6) * 0.018; wiggle = 0.14; look = Math.sin(time * 1.7) * 0.12; break; }
      case 'dizzy': { const q = clamp(t / D.dizzy), e = 1 - smooth(clamp((q - 0.85) / 0.15)); out = Math.min(1.1, past(clamp(t / 260))); roll = Math.sin(time * 5) * 0.15 * e; pitch = Math.cos(time * 5) * 0.1 * e; look = Math.sin(time * 5) * 0.4 * e; lift = 0.5 * hump(t / 500); mood = 'ouch'; wiggle = 0.3; break; }
      case 'dive': { const q = clamp(t / D.dives); out = 1 - smooth(q) + 0.12 * hump(q * 2); pitch = 0.4 * hump(q); lift = 0.8 * hump(q); throws = q; break; }
      // It is thrown out of the ground, falls over like a tree and stays down.
      case 'dead': { const q = clamp(t / FALLS); out = 1 + 0.25 * hump(clamp(t / 240)) * reacts.fling; roll = 1.3 * q * q - 0.09 * hump(clamp((t - FALLS) / 170)); lift = 1.3; mood = 'ouch'; size = 1 - smooth(clamp((t - 620) / 260)); break; }
      case 'sprout': size = past(clamp(t / MOLETAIN.sprout)); throws = 1; break;
    }
    const hit = sinceHit < 0.4 && state !== 'dead' ? Math.exp(-sinceHit * 9) : 0;
    // Only the rock was hit when it is down there, so nothing but that gives a little.
    if (hit && !under) { squash *= 1 - 0.12 * reacts.squash * hit * Math.cos(sinceHit * 26); nod -= 0.3 * reacts.bend * hit; if (state === 'tired') mood = 'ouch'; }
    this.dug += (out - this.dug) * Math.min(1, seconds * (state === 'slap' ? 40 : 22));
    const up = this.dug, shown = clamp(up);
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.setScalar(SIZE * Math.max(0.01, size));
    this.all.position.y = state === 'dead' ? 0.5 * clamp(t / FALLS) ** 2 : 0; this.all.rotation.set(pitch * shown + (under ? pitch : 0), 0, roll + (under ? hit * Math.sin(sinceHit * 50) * 0.08 : 0));
    this.beast.visible = up > 0.12; this.beast.position.set(0, mix(-0.95, 0, Math.min(1.2, up)), mix(-0.35, 0, shown)); this.beast.scale.set(1 / Math.sqrt(squash), squash, 1);
    this.mount.position.set(0, mix(-DEEP, 0.36, up) * (squash > 1 ? 1 : squash), mix(0, -0.24, shown)); this.mount.rotation.x = mix(0, -0.16, shown);
    this.flag.rotation.y = Math.sin(time * 3.1) * 0.35; this.flag.scale.x = 1 + Math.sin(time * 5) * 0.08;
    this.head.rotation.set(nod, look, 0); this.star.rotation.z = Math.sin(time * 8) * wiggle; this.star.scale.setScalar(1 + Math.sin(time * 11) * wiggle * 0.5);
    this.arms.forEach((arm, i) => { const k = i ? 1 : -1; arm.rotation.set(-lift, k * (0.12 + lift * 0.12), k * lift * 0.12); });
    this.clods.forEach((clod, i) => { const q = (time * 2.1 + i / CLODS) % 1, a = i * 2.4 + Math.floor(time * 2.1 + i / CLODS); clod.visible = throws > 0.05; const far = 0.75 + q * 0.6; clod.position.set(Math.sin(a) * far, mix(0.4, 0.05, shown) + hump(q) * 0.6 * (0.4 + 0.6 * throws), Math.cos(a) * far); clod.rotation.set(q * 6, a, 0); clod.scale.setScalar(Math.max(0.001, (0.5 + 0.7 * hump(q)) * Math.min(1, hump(q) * 4) * clamp(throws * 5))); }); // from nothing to nothing, because each begins anew somewhere else
    for (const [name, f] of Object.entries(this.faces)) f.visible = name === mood;
    this.light(under ? 0 : whiteAt(imp, now), hot);
  }
}
