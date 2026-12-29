// How the Blarebell looks: a round purple bulb with a face that grew between stones, as its friend the Grumpeak's are: it sits in a ring of them, with moss, green
// shoots on its head and roots for feet, and blows into its own big orange flower, which grows out of a stone cup.
// It moves as the Oompaw does, see oompaw-figure.ts: the flower is the horn, and it is wide open just before the blast.
import * as THREE from 'three';
import { hornNow } from '../../../rules/features/kinds/blarebell';
import { even, MARK, petal, spot, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, faceOn, join, lathe, O, onFace, TAU, type Mood, type P } from './beast';
import { ROCK } from './moletain-figure';
import { OompawFigure, type OompawShapes } from './oompaw-figure';

const BULB = 0x9a6bb0, STRIPE = 0xc79bd0, PALE = 0xf0dcea, ROOT = 0xe9d3b4, GREEN = [0x6fa651, 0x55893f] as const, FLOWER = [0xf5913a, 0xffb84d] as const, DEEP = 0x7d2f4a, BROW = 0x6b4585, BLUSH = 0xf08f9a, MOSS = [0x7fae58, 0x5f9449] as const;
const HEAD: Egg = { at: O, size: [0.36, 0.31, 0.32] };

function shapes(): OompawShapes {
  const body = new Model();
  body.add(lathe([[0, 0.1], [0.24, 0.14], [0.42, 0.3], [0.46, 0.46], [0.38, 0.66], [0.26, 0.8], [0.2, 0.9]], 30), BULB); even(body.parts[0]!, 0.45);
  // Its skin runs down in stripes, as on an onion.
  for (let i = 0; i < 9; i++) { const a = (i + 0.5) / 9 * TAU, at = (r: number, y: number): P => [Math.sin(a) * r, y, Math.cos(a) * r]; body.mark(tube([at(0.27, 0.8), at(0.392, 0.66), at(0.467, 0.46), at(0.425, 0.3), at(0.25, 0.145)], t => 0.007 + 0.013 * Math.sin(Math.PI * t), 14, 5), STRIPE); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5, out = (r: number, y: number): P => [Math.sin(a) * r, y, Math.cos(a) * r]; body.add(tube([out(0.16, 0.18), out(0.34, 0.1), out(0.46, 0.04), out(0.56, 0.05)], t => 0.062 - 0.042 * t, 10, 7), ROOT); }
  // The stones it grew between: big ones all around below, with moss on some, and plates up its back. In front they stay low, so that the face is free.
  for (let i = 0; i < 9; i++) {
    const a = (i + 0.5) / 9 * TAU, front = Math.cos(a) > 0.6, s = (front ? 0.13 : 0.19) + 0.02 * (i % 3), r = 0.45, y = front ? 0.14 : 0.2 + 0.05 * (i % 2);
    body.add(new THREE.DodecahedronGeometry(1, 0), ROCK[i % 3]!, [Math.sin(a) * r, y, Math.cos(a) * r], [i, a, i * 0.7], [s, s * 0.95, s * 0.8]);
    if (i % 3 === 1) body.add(ball(10, 7), MOSS[i % 2]!, [Math.sin(a) * (r + 0.01), y + s * 0.72, Math.cos(a) * (r + 0.01)], [0.2, a, 0], [s * 0.75, s * 0.3, s * 0.65]);
  }
  for (const [a, y, r, s] of [[Math.PI, 0.55, 0.42, 0.18], [2.4, 0.62, 0.38, 0.14], [-2.4, 0.6, 0.39, 0.15], [Math.PI + 0.25, 0.78, 0.28, 0.12]] as const) body.add(new THREE.DodecahedronGeometry(1, 0), ROCK[s > 0.14 ? 0 : 1], [Math.sin(a) * r, y, Math.cos(a) * r], [0.3, a, 0.5], [s, s * 1.05, s * 0.6]);
  const head = new Model();
  head.add(ball(28, 20), BULB, O, O, HEAD.size); even(head.parts[0]!, 0.7);
  head.mark(ball(22, 16), PALE, [0, -0.05, 0.1], O, [0.285, 0.225, 0.236]); even(head.parts[1]!, 0.7);
  // The shoots on its head, which stand up when it holds its breath.
  const hat = new Model();
  hat.add(lathe([[0, 0.12], [0.1, 0.09], [0.19, 0.02], [0.22, -0.04]], 24), BULB);
  for (const [a, lean, long, c] of [[0.2, 0.35, 0.4, 0], [2.2, 0.5, 0.33, 1], [4.2, 0.45, 0.36, 0], [5.4, 0.75, 0.26, 1]] as const) hat.in([Math.sin(a) * 0.03, 0.07, Math.cos(a) * 0.03], [0, a, 0], () => hat.add(petal(9, 8), GREEN[c], O, [lean, 0, 0], [0.065, long, 0.028]));
  // A cap of three stones that the shoots grow out of.
  for (const [a, s] of [[3.1, 0.12], [1.25, 0.085], [5.0, 0.095]] as const) hat.add(new THREE.DodecahedronGeometry(1, 0), ROCK[s > 0.1 ? 0 : 1], [Math.sin(a) * 0.15, 0.05, Math.cos(a) * 0.15], [a, 0.4, 0], [s, s * 0.8, s]);
  const cheek = new Model(); cheek.add(ball(20, 14), PALE, O, O, 1); even(cheek.parts[0]!, 0.75); cheek.mark(ball(12, 8), BLUSH, [0, 0.05, 0.87], O, [0.42, 0.32, 0.18]);
  const horn = new Model(), way: P[] = [O, [0, -0.2, 0.27], [0, -0.44, 0.57], [0, -0.6, 0.78]];
  horn.add(tube(way, t => 0.034 + 0.05 * t ** 1.3, 20, 12), GREEN[0]);
  // A leaf on the stem, and the green cup that the flower sits in.
  horn.add(petal(9, 7), GREEN[1], [0.04, -0.3, 0.38], [0.5, 0, -1.1], [0.09, 0.32, 0.03]).add(petal(9, 7), GREEN[1], [-0.04, -0.42, 0.52], [0.5, 0, 1.1], [0.08, 0.27, 0.03]);
  const bell = new Model(), LEAN = 1.28;
  bell.add(lathe([[0.09, -0.02], [0.11, 0.08], [0.15, 0.17], [0.22, 0.25], [0.29, 0.29]], 30), FLOWER[0], O, [LEAN, 0, 0]);
  bell.mark(lathe([[0.28, 0.285], [0.2, 0.25], [0.12, 0.165], [0, 0.13]], 26), DEEP, O, [LEAN, 0, 0]);
  bell.in(O, [LEAN, 0, 0], () => {
    // Its rim opens in eight petals that curl back.
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, c = i % 2; bell.in([Math.sin(a) * 0.2, 0.27 + 0.012 * c, Math.cos(a) * 0.2], [0, a, 0], () => { bell.add(petal(10, 8), FLOWER[c]!, O, [1.2, 0, 0], [0.105, 0.36, 0.03]); }); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, d = 0.05; bell.add(new THREE.CapsuleGeometry(0.011, 0.16, 3, 6), FLOWER[1], [Math.sin(a) * d, 0.24, Math.cos(a) * d], [Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25]).blob(FLOWER[1], [Math.sin(a) * (d + 0.03), 0.335, Math.cos(a) * (d + 0.03)], 0.024); }
  });
  // The stone cup it grows out of: a ring of seven.
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; bell.in(O, [LEAN, 0, 0], () => bell.add(new THREE.DodecahedronGeometry(1, 0), ROCK[i % 3]!, [Math.sin(a) * 0.15, 0.07, Math.cos(a) * 0.15], [i, a, 0], [0.078, 0.095, 0.062])); }
  for (const a of [0.6, 2.2, 3.8, 5.4]) bell.in(O, [LEAN, 0, 0], () => bell.add(petal(8, 6), GREEN[1], [Math.sin(a) * 0.09, -0.03, Math.cos(a) * 0.09], [0.2, a, 0], [0.05, 0.15, 0.022]));
  // Where the Oompaw has its sled: a big leaf that the flower rests and slides on.
  const leaf = new Model(); leaf.add(petal(14, 10), GREEN[0], [0, 0.07, -0.4], [Math.PI / 2 - 0.06, 0, 0], [0.27, 0.92, 0.045]).mark(tube([[0, 0.115, -0.35], [0, 0.13, 0.05], [0, 0.15, 0.42]], t => 0.018 - 0.01 * t, 10, 5), GREEN[1]);
  const face = (mood: Mood, puffed: boolean) => join([...faceOn(HEAD, mood, { apart: 0.14, eyes: 0.045, w: 0.082, h: 0.098, brow: BROW, blush: BLUSH, cheek: [0.24, -0.07, 0.001] }), ...(puffed ? [spot(MARK, [0, -0.12, 0.3], [0.03, 0.026, 0.02])] : onFace(HEAD, mood === 'ouch' ? 'oh' : 'smile', -0.11, 0.045))]);
  const arm = (k: number) => { const s = new Model(); s.add(tube([O, [k * 0.09, -0.06, 0.2], [-k * 0.12, 0.0, 0.38], [-k * 0.29, 0.03, 0.42]], t => 0.06 - 0.02 * t, 12, 8), GREEN[0]).add(petal(8, 6), GREEN[1], [-k * 0.24, 0.0, 0.42], [0, 0, k * 1.2], [0.07, 0.17, 0.035]); return join(s.parts); };
  return { body: join(body.parts), head: join(head.parts), hat: join(hat.parts), cheek: join(cheek.parts), horn: join(horn.parts), bell: join(bell.parts), sled: join(leaf.parts), arms: [-1, 1].map(arm), faces: { calm: face('calm', false), puff: face('calm', true), cross: face('cross', true), ouch: face('ouch', false) } };
}
let made: OompawShapes | null = null;
export class BlarebellFigure extends OompawFigure { constructor() { super(made ??= shapes(), hornNow); } }
