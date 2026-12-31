// How the Grumpeak looks: a small snowy mountain with a cross face in the rock, hands of boulders, moss, and a spruce on its peak. That tree is all you see of it
// while it digs. It moves as the Moletain does, see moletain-figure.ts.
import * as THREE from 'three';
import { digNow } from '../../../rules/features/kinds/grumpeak';
import { tells } from '../../../rules/features/kinds/tells';
import { kindOf } from '../../../rules/features/kinds';
import { clamp, mix } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, petal, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, faceOn, join, O, onFace, part, put, type Mood } from './beast';
import type { Strip } from './figures';
import { mountain, MoletainFigure, ROCK, SNOW, type MoleShapes } from './moletain-figure';

const STONE = 0xc2c6d3, MOSS = [0x7fae58, 0x5f9449] as const, BROW = 0x6f9f50, SPRUCE = [0x3d7a66, 0x4b8c72] as const, TRUNK = 0x7a5240, SOIL = 0x74503f, BLUSH = 0xd99a9c;
const HEAD: Egg = { at: O, size: [0.47, 0.37, 0.3] };

function shapes(): MoleShapes {
  const mount = new Model(), ROWS = [[0.86, -0.1], [0.78, 0.26], [0.62, 0.66], [0.38, 1.02], [0.16, 1.3], [0, 1.4]] as const;
  mount.add(mountain(ROWS, 7), ROCK[0]);
  mount.add(mountain([[0.47, 0.88], [0.38, 1.02], [0.16, 1.3], [0, 1.42]].map(([r, y]) => [r!, y! + 0.012] as const), 7 + 78.2 * 2, 9, 0.035), SNOW);
  for (const [a, y, r] of [[1.9, 0.55, 0.68], [-1.7, 0.62, 0.64], [2.9, 0.4, 0.74], [-2.6, 0.5, 0.7]] as const) mount.add(ball(10, 7), MOSS[y > 0.5 ? 0 : 1], [Math.sin(a) * r, y, Math.cos(a) * r * 0.92], [0.3, a, 0], [0.2, 0.09, 0.13]);
  for (const [a, y, r, s] of [[1.4, 0.06, 0.86, 0.2], [-1.2, 0.04, 0.86, 0.22], [3.3, 0.08, 0.84, 0.2], [-2.3, 0.06, 0.88, 0.17]] as const) mount.add(new THREE.DodecahedronGeometry(1, 0), ROCK[2], [Math.sin(a) * r, y, Math.cos(a) * r * 0.92], [a, a * 2, 0], s);
  // The spruce on its peak, which sways.
  const tree = new Model();
  tree.add(new THREE.CylinderGeometry(0.03, 0.042, 0.2, 7), TRUNK, [0, -0.24, 0]);
  for (const [i, [y, r, h]] of ([[-0.06, 0.21, 0.26], [0.1, 0.165, 0.24], [0.25, 0.115, 0.22]] as const).entries()) tree.add(new THREE.ConeGeometry(r, h, 10), SPRUCE[i % 2]!, [0, y, 0]);
  tree.add(ball(9, 6), SNOW, [0, 0.35, 0], O, [0.045, 0.035, 0.045]);
  const body = new Model();
  body.add(new THREE.DodecahedronGeometry(1, 1), ROCK[0], [0, 0.36, 0], O, [0.8, 0.46, 0.68]);
  const head = new Model();
  head.parts.push(even(part(put(ball(28, 20), O, O, HEAD.size), STONE), 0.65));
  // Moss grows over it like a cap, and a tuft hangs down on each side.
  for (const [x, y, z, w] of [[0, 0.34, -0.03, 0.23], [-0.25, 0.28, -0.05, 0.17], [0.25, 0.28, -0.05, 0.17], [-0.42, 0.08, 0, 0.12], [0.42, 0.08, 0, 0.12]] as const) head.add(ball(12, 8), MOSS[Math.abs(x) > 0.3 ? 1 : 0], [x, y, z], O, [w, w * 0.55, w * 0.95]);
  // Its nose: a small round pebble. It is turned and scaled by the pose, so it is round.
  const nose = new Model(); nose.add(ball(14, 10), ROCK[1], [0, 0, -0.2], O, [0.085, 0.07, 0.07]);
  const face = (mood: Mood) => join([...faceOn(HEAD, mood, { apart: 0.17, eyes: 0.06, w: 0.086, h: 0.1, brow: BROW, blush: BLUSH, cheek: [0.29, -0.09, 0.052] }), ...onFace(HEAD, mood === 'ouch' ? 'oh' : 'frown', -0.19, 0.06)]);
  const arm = (k: number) => {
    const s = new Model(); s.add(tube([[-k * 0.1, 0, 0], [k * 0.14, 0.02, 0.18], [k * 0.13, -0.1, 0.42]], t => 0.15 - 0.03 * t, 8, 6), ROCK[2]);
    s.add(new THREE.DodecahedronGeometry(1, 0), ROCK[1], [k * 0.13, -0.11, 0.56], [0.4, k * 0.5, 0], [0.24, 0.15, 0.22]);
    for (let i = 0; i < 3; i++) { const a = (i - 1) * 0.55; s.add(new THREE.DodecahedronGeometry(1, 0), ROCK[0], [k * 0.13 + Math.sin(a) * 0.23, -0.14, 0.56 + Math.cos(a) * 0.21], [a, i, 0], [0.095, 0.08, 0.11]); }
    s.add(petal(8, 6), MOSS[0], [k * 0.13, 0.02, 0.5], [1.2, 0, 0], [0.1, 0.16, 0.05]);
    return join(s.parts);
  };
  const clod = new Model(); clod.add(new THREE.IcosahedronGeometry(0.1, 0), SOIL);
  return { mount: join(mount.parts), flag: join(tree.parts), body: join(body.parts), head: join(head.parts), star: join(nose.parts), arms: [-1, 1].map(arm), clod: join(clod.parts), faces: { calm: face('calm'), cross: face('cross'), ouch: face('ouch') } };
}
let made: MoleShapes | null = null;
export class GrumpeakFigure extends MoletainFigure { constructor() { super(made ??= shapes(), digNow); } }

/** The way that it charges along under the ground. */
const slapped = new Set<number>();
export function grumpeakStrip(imp: SeenImp): Strip | null {
  // Its slap: the ground in front of it, first where its hands land and then as far as stones come up. What the strip shows is all that can be hit.
  const { lane, row, slam, raises, slaps } = digNow(), { state, t } = imp, far = kindOf(imp).power?.reach ?? 1;
  if (state === 'slap') slapped.add(imp.id); else if (state !== 'tired') slapped.delete(imp.id);
  if (lane && (state === 'wind' || slapped.has(imp.id))) {
    const long = row.first + (row.count - 1) * row.apart * far, all = long + 2 * lane, hands = (slam.reach * far + lane) / all, since = state === 'tired' ? slaps + t : t, ends = row.warns + row.count * row.each;
    // With swings that announce themselves, only the stones show: they come after its hands.
    if (state === 'wind' && tells('moletain')) return null;
    if (state === 'wind') return { long, wide: lane, look: 'crack', fill: hands * clamp(t / raises), show: clamp(t / 110), aims: true };
    return since > ends + 200 ? null : { long, wide: lane, look: 'crack', fill: mix(hands, 1, clamp(since / ends)), show: 1 - clamp((since - ends) / 200), aims: false };
  }
  const { charge } = digNow(), reach = kindOf(imp).power?.reach ?? 1;
  if (!charge || (imp.state !== 'crouch' && imp.state !== 'spring')) return null;
  const strip = { long: charge.long * reach, wide: charge.wide * reach, look: 'charge' as const };
  return imp.state === 'crouch' ? { ...strip, fill: clamp(imp.t / charge.warns), show: clamp(imp.t / 110), aims: true } : { ...strip, fill: 1, show: 1 - clamp(imp.t / 350), aims: false };
}
