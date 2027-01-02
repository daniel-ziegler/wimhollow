// The cook in the Mushroom Hollow: a mushroom whose hat is the lid of its pot. Its shape, made piece by piece so that no picture waits for it, and how it moves.
// rules/features/cook.ts says what it does, and features/cook.ts here draws its fire, its steam and the smell of its soup.
import * as THREE from 'three';
import { known } from './settle';
import { ball, eye, MARK, onEgg, piece, spot } from './face';
import { inkFill, inkLine, marks, PERSON, shadow, SOLID } from './ink';
import { CLOTHS as C, egg, FLAT, merged, place, rope, SIDES, skin, tint } from './luggage';
import { bare, boulder, join, part, put } from './shapes';
import { simpler } from './simpler';
import { cut, tube, turned, type Three, type Tones } from './soft';

const HEAD = { at: [0, 0.78, 0.02], size: [0.47, 0.42, 0.42] } as const;
const STALK: Tones = [0xb39a92, 0xf0dcc4, 0xfff3e0], FEET: Tones = [0x9a8088, 0xd9bfb0, 0xf0dccb], CAP: Tones = [0x7f3f45, 0xc9785a, 0xeaa877], APRON: Tones = [0x4b6f78, 0x86b3b0, 0xb8d8cc], IRON: Tones = [0x2b2748, 0x57527f, 0x948fbe], SOUP: Tones = [0xb8743c, 0xf2b63d, 0xffe08a];
/** Where its pot is, as seen from it, and how high its soup stands. */
export const POT = { x: -1.42, z: 0.62, soup: 0.34 + 0.5 * 1.07 } as const;
export const COOK = { tall: 2.1, wide: 0.75 } as const;
/** What moves by itself: the hat is lifted, and the arm with the ladle stirs. Each turns around the place given here. */
const TURNS = { body: [0, 0, 0], hat: [0, 1.4, -0.1], arm: [POT.x, POT.soup, POT.z], still: [0, 0, 0] } as const satisfies Record<string, Three>;
type Tag = keyof typeof TURNS;

const hand = ([x, y, z]: Three, r: number) => [place(ball(16, 11), STALK, [x, y, z], FLAT, [r, r * 0.95, r]), ...[-1, 0, 1].map(k => place(ball(10, 7), STALK, [x + k * r * 0.6, y - r * 0.25, z + r * 0.75], FLAT, [r * 0.38, r * 0.42, r * 0.5]))];
const limb = (a: Three, b: Three, c: Three) => place(tube([a, b, c], () => 0.075, 16, 13), STALK);
const curved = (wide: number, thick: number) => bare(piece(new THREE.TorusGeometry(wide, thick, 7, 18, Math.PI * 0.74), MARK, FLAT, [0, 0, Math.PI * 1.13], [1, 0.72, 1]));

function* parts(): Generator<readonly [Tag, THREE.BufferGeometry[]]> {
  const body = merged(0.16, egg([0, 0.42, 0], [0.56, 0.42, 0.5]), egg(HEAD.at, HEAD.size), egg([0, 1.12, 0], [0.32, 0.22, 0.3]));
  yield ['body', [simpler(skin(p => Math.max(body(p), -p.y), [-0.68, -0.04, -0.62], [0.68, 1.42, 0.62], 0.03, STALK, c => { if (c.p.y < 0.16) tint(c, FEET, 0.6); }), 0.045)]];
  yield ['body', [...SIDES.map(s => place(ball(18, 12), FEET, [s * 0.24, 0.06, 0.44], FLAT, [0.17, 0.09, 0.17])),
    ...SIDES.flatMap(s => [...onEgg(HEAD, s * 0.17, 0.05, 0.001, eye(0.095, 0.108)), ...onEgg(HEAD, s * 0.285, -0.045, 0, [spot(0xe39a86, FLAT, [0.052, 0.03, 0.006])])]), ...onEgg(HEAD, 0, -0.05, 0.006, [curved(0.05, 0.009)])]];
  // Its apron: the body a little wider, cut out in front.
  yield ['body', [simpler(skin(p => cut(body(p) - 0.025, Math.max(p.y - 0.47 - 0.04 * Math.cos(p.x * 6), 0.1 - p.y, Math.abs(p.x) - 0.42, -p.z), 0.025), [-0.66, 0.06, -0.1], [0.66, 0.68, 0.66], 0.022, APRON, c => { if (c.p.y < 0.165 || c.p.y > 0.46) tint(c, C.cream, 0.9); }), 0.03)]];
  yield ['body', [limb([0.46, 0.62, 0.12], [0.68, 0.42, 0.3], [0.4, 0.42, 0.5]), ...hand([0.36, 0.43, 0.54], 0.09)]];
  // The hat, wide and low like a lid, with gills below and a knob on top. It is tipped back.
  const hat = [place(turned([[0, 0.02], [0.5, -0.03], [0.93, -0.14], [1, -0.1], [0.96, 0.03], [0.76, 0.23], [0.42, 0.37], [0, 0.42]], 36, 52), CAP, FLAT, FLAT, [1, 1, 1], c => { const { x, y, z } = c.p, r = Math.hypot(x, z); if (y < 0.02 && r < 0.95 && c.n.y < 0) tint(c, STALK, 0.9); }),
    place(turned([[0, 0.38], [0.1, 0.38], [0.075, 0.46], [0.15, 0.54], [0.12, 0.63], [0, 0.65]], 16, 20), C.wood),
    ...([[0.3, 0.7, 1], [1.3, 0.5, 0.8], [2.2, 0.75, 0.9], [3.4, 0.55, 1.1], [4.3, 0.75, 0.8], [5.3, 0.6, 1.1], [0.85, 0.85, 0.6], [5.85, 0.86, 0.6], [2.8, 0.86, 0.6]] as const).map(([a, d, k]) => { const y = 0.42 * Math.sqrt(1 - (d / 1.02) ** 2.2); return bare(place(ball(16, 10), STALK, [Math.sin(a) * d, y - 0.03 * d, Math.cos(a) * d], [Math.cos(a) * d * 0.75, 0, -Math.sin(a) * d * 0.75], [0.11 * k, 0.03, 0.11 * k])); })];
  yield ['hat', hat.map(shape => put(shape, TURNS.hat, [-0.3, 0, 0.1]))];
  const from: Three = [-0.68, 1.34, 0.5], to: Three = [-1.28, 0.92, 0.66];
  yield ['arm', [limb([-0.45, 0.66, 0.1], [-0.72, 0.62, 0.3], [-0.8, 0.86, 0.5]), ...hand([-0.8, 0.9, 0.55], 0.095), rope([from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.02, (from[2] + to[2]) / 2], to], 0.026, C.wood), place(ball(18, 12), C.wood, [to[0] - 0.07, to[1] - 0.05, to[2] + 0.02], FLAT, [0.12, 0.086, 0.12])]];
  const { x, z } = POT, r = 0.5, y = 0.34, stones = [0x8d849a, 0xa59aa0, 0xb8ab9f], RING = 0.62;
  yield ['still', [...Array.from({ length: 13 }, (_, i) => { const a = i / 13 * Math.PI * 2; return part(boulder(0.13 + 0.025 * (i * 3 % 4), i + 11), stones[i % 3]!, x + Math.sin(a) * RING, 0.08, z + Math.cos(a) * RING); }),
    ...[0, 1, 2].map(i => { const a = i * 2.1 + 0.4; return rope([[x + Math.sin(a) * RING * 0.75, 0.06, z + Math.cos(a) * RING * 0.75], [x, 0.15, z], [x - Math.sin(a) * RING * 0.3, 0.2, z - Math.cos(a) * RING * 0.3]], 0.05, C.wood); }),
    ...[0, 1, 2].map(i => { const a = i * 2.094 + 0.5; return rope([[x + Math.sin(a) * 0.4, 0.44, z + Math.cos(a) * 0.4], [x + Math.sin(a) * 0.525, 0, z + Math.cos(a) * 0.525]], 0.035, IRON); })]];
  yield ['still', [place(turned([[0, 0], [r * 0.6, 0], [r * 0.95, r * 0.35], [r * 1.02, r * 0.75], [r * 0.88, r * 1.15], [r * 0.95, r * 1.24], [r * 0.84, r * 1.24], [r * 0.8, r * 1.02], [0, r]], 32, 36), IRON, [x, y, z]), place(new THREE.TorusGeometry(r * 0.91, r * 0.075, 9, 38), IRON, [x, y + r * 1.23, z], [Math.PI / 2, 0, 0]),
    bare(place(new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.02, 36), SOUP, [x, POT.soup, z])), ...SIDES.map(s => place(new THREE.TorusGeometry(r * 0.19, r * 0.05, 7, 16), IRON, [x + s * r * 1.06, y + r * 0.95, z])),
    // Rings of squash and two glowcaps swim in it, for whoever looks closely.
    ...([[0.4, 0.5], [2.3, 0.45], [4.1, 0.55]] as const).map(([a, d]) => place(new THREE.TorusGeometry(r * 0.1, r * 0.05, 7, 14), [0xb85a34, 0xf28d42, 0xffc27c], [x + Math.sin(a) * d * r, POT.soup + 0.01, z + Math.cos(a) * d * r], [Math.PI / 2, 0, 0])),
    ...([[1.4, 0.2], [3.3, 0.62]] as const).map(([a, d]) => place(ball(12, 8), [0x5d8fb0, 0xa9e0e6, 0xe4fbf6], [x + Math.sin(a) * d * r, POT.soup + 0.01, z + Math.cos(a) * d * r], FLAT, [r * 0.13, r * 0.09, r * 0.13]))]];
}

let paints: readonly (readonly [THREE.ShaderMaterial, number])[] | null = null;
function meshes(shape: THREE.BufferGeometry) {
  const what = marks(PERSON | SOLID);
  return (paints ??= [[shadow, 0], [inkFill(what), 1], [inkLine(what, true), 1]]).map(([paint, order]) => { const mesh = new THREE.Mesh(shape, paint); mesh.renderOrder = order; mesh.frustumCulled = false; return mesh; });
}
/** A tiny piece in each of its paints, so that they are ready before it shows. */
export const sample = () => meshes(join([place(ball(4, 3), STALK)]));

/** So long its hat is up when a mix turns out right or wrong, in milliseconds. */
const CHEERS = 2600, SHAKES = 900;
export class MushroomCook {
  readonly group = known(new THREE.Group(), 'Mushroom cook');
  private readonly making = parts(); private readonly made: Record<Tag, THREE.BufferGeometry[]> = { body: [], hat: [], arm: [], still: [] };
  private readonly at = {} as Record<Tag, THREE.Group>;
  whole = false;
  /** Makes some more of it, for about so many milliseconds. */
  make(most: number) {
    for (const until = performance.now() + most; !this.whole && performance.now() < until;) {
      const next = this.making.next();
      if (!next.done) { this.made[next.value[0]].push(...next.value[1]); continue; }
      for (const tag of Object.keys(TURNS) as Tag[]) {
        const [x, y, z] = TURNS[tag], turns = this.at[tag] = new THREE.Group();
        turns.position.set(x, y, z); turns.add(...meshes(join(this.made[tag].splice(0)).translate(-x, -y, -z))); this.group.add(turns);
      }
      this.whole = true;
    }
  }
  /** answer: what came of the last mix, and how many milliseconds ago. */
  frame(now: number, answer: { right: boolean; ms: number } | null) {
    const s = now / 1000, { body, hat, arm } = this.at, breath = Math.sin(s * 1.9), glad = answer?.right && answer.ms < CHEERS ? Math.sin(answer.ms / CHEERS * Math.PI) : 0, no = answer && !answer.right && answer.ms < SHAKES ? Math.sin(answer.ms / 60) * (1 - answer.ms / SHAKES) : 0;
    // Now and then it lifts its hat a little by itself, like a lid over steam.
    const puffs = Math.max(0, Math.sin(s * 0.7)) ** 12 * Math.abs(Math.sin(s * 9)), hop = glad * Math.abs(Math.sin(now / 170));
    const tall = 1 + 0.014 * breath + 0.05 * hop;
    body.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall)); body.position.y = hop * 0.12; body.rotation.y = no * 0.18;
    hat.position.y = TURNS.hat[1] * tall + hop * 0.12 + 0.05 * puffs + 0.42 * glad; hat.rotation.set(-0.12 * glad, no * 0.18, 0.025 * Math.sin(s * 1.9 - 0.6) + 0.1 * glad);
    const turn = s * (glad ? 5 : 1.7);
    arm.position.set(TURNS.arm[0] + 0.05 * Math.sin(turn), TURNS.arm[1] + 0.012 * breath, TURNS.arm[2] + 0.05 * Math.cos(turn)); arm.rotation.y = 0.05 * Math.sin(turn);
  }
}
