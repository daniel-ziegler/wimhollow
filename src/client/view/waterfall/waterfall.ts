// The waterfall at the pond by the start, the stream above it and the spring that it comes from. rules/waterfall.ts says where everything is.
// The ground of its bank is painted by forest/paint.ts with bank.ts. This has the rocks, the water, and the plants of its own.
import * as THREE from 'three';
import { chance, CHUNK, type Wild } from '../../../rules/forest';
import { AROUND_SPRING, BANK, besideStream, FALLS, fallsAt, fromFalls, SPRING } from '../../../rules/waterfall';
import type { PlantKind } from '../forest/style';
import { pictureAt } from '../decoded';
import { NUMBERS, PLANTS, type Bed } from '../forest/plants';
import { inkPicture, marks, SOLID } from '../ink';
import type { Look } from '../land';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import falls from './falls.webp';
import fallsDepth from './fallsDepth.webp';
import { FRAMES, REACH } from './picture';
import spring from './spring.webp';
import springDepth from './springDepth.webp';
import type { Shift } from './bank';
import { FEET, LANDED, moved, runsOff, splash, stream, surface } from './water';

const spring_ = (u: number, v: number): readonly [number, number] => [u + SPRING.u, v + SPRING.v - 0.2];
/** Lily pads whose middles are closer than this lie on top of each other. The pond had too many of those, so only the first of them stays. */
const PADS_APART = 0.72;
/** Plants that always stand there. */
const PLANTED: readonly (readonly [kind: PlantKind, u: number, v: number, color?: number])[] = [
  ['fern', -4.7, -1.3], ['fern', 5.9, -1.5], ['fern', 4.45, -1.5], ['broad', -3.4, -4.1], ['fern', 3.9, -4.1], ['fern', -2.1, -4.9], ['broad', 4.4, -3.7], ['fern', 2.6, -5.6], ['fern', -4.6, -5.8], ['broad', -2.2, -6.9], ['fern', 5.6, -6.3], ['fern', -5.7, -5], ['broad', 3.4, -7.8],
  ['iris', ...spring_(-3.9, 1), 1], ['iris', ...spring_(-3.7, 1.6), 0], ['iris', ...spring_(4.2, 0.4), 1], ['fern', ...spring_(-2.6, -3.1)], ['fern', ...spring_(2.6, -2.9)], ['broad', ...spring_(0.2, -2.9)],
  ['pad', ...spring_(-1.75, -0.6)], ['pad', ...spring_(-1.2, -0.85)], ['pad', ...spring_(1.75, 0.95)],
  // Tufts at the foot of the two rocks on the crest and of those before the bank.
  ...[2.95, 3.15, -1.7, -1.45].flatMap((u, n) => [['grass', u, -3.42 + (n % 3) * 0.07], ['grass', u + 0.12, -3.34]] as const),
  ...[-4.9, -4.5, -4.1, -3.6, -3.3, 4.3, 4.7, 5.1, 5.6, -5.9, -5.4, 5.8, 6.3].map((u, n) => ['grass', u, (Math.abs(u) > 5.3 ? -2.75 : -1.4) + (n % 3) * 0.1] as const),
];
/** Whether anything wider than grass would stand in one of the rocks as they are drawn. Some of them are drawn beside the place where they stop people, which is all that `growBed` knows. */
const ROCKS = [...FALLS, ...AROUND_SPRING], LEAVES = 0.3;
const inRock = (u: number, v: number) => ROCKS.some(b => ((u - b.u) / (b.wide + LEAVES)) ** 2 + ((v - b.v) / (b.deep + LEAVES)) ** 2 < 1);
/** From how far away it is drawn, in tiles past the edge of the picture. */
const MIDDLE = fallsAt(0, -8), WIDE = 14;

export class Waterfall {
  readonly group = new THREE.Group();
  private readonly by: Shift;
  constructor(private readonly wild: Wild, uTime: THREE.IUniform, uPeople: THREE.IUniform) {
    const by = this.by = wild.falls!;
    this.group.add(stream(uTime, uPeople, by), surface(uTime, this.at(0.6, 0.6), moved(FEET.falls, by), moved(LANDED, by), true), surface(uTime, this.at(SPRING.u, SPRING.v), moved(FEET.spring, by), [spring_(0, 0.2), spring_(0.3, 0.35)].map(([u, v]) => ({ ...this.at(u, v), hard: 0.6 })), false, (x, z) => runsOff(x, z, by)), splash(uTime, by));
    void this.rocks('falls', falls, fallsDepth); void this.rocks('spring', spring, springDepth);
    this.group.visible = false;
  }

  private at(u: number, v: number) { const { x, z } = fallsAt(u, v); return { x: x + this.by.x, z: z + this.by.z }; }

  private async rocks(which: keyof typeof FRAMES, picture: string, depth: string) {
    const { frame } = FRAMES[which], middle = FRAMES[which].middle.clone().add(new THREE.Vector3(this.by.x, 0, this.by.z)), [left, low, right, high] = frame, [seen, near] = await Promise.all([pictureAt(picture), pictureAt(depth)]);
    seen!.colorSpace = THREE.SRGBColorSpace; seen!.anisotropy = 4; seen!.premultiplyAlpha = true; near!.generateMipmaps = false; near!.minFilter = THREE.LinearFilter;
    const paint = inkPicture({ right: RIGHT, up: UP, middle, frame }, { ...marks(SOLID), defines: { NEAR: REACH } }), card = new THREE.BufferGeometry();
    Object.assign(paint.uniforms, { uNear: { value: near }, uFrom: { value: LOOK_FROM } }); paint.uniforms.uPicture!.value = seen;
    card.setAttribute('position', new THREE.Float32BufferAttribute([[left, low], [right, low], [right, high], [left, high]].flatMap(([a, b]) => middle.clone().addScaledVector(RIGHT, a!).addScaledVector(UP, b!).toArray()), 3)); card.setIndex([0, 1, 2, 0, 2, 3]);
    const mesh = new THREE.Mesh(card, paint); mesh.renderOrder = -1.5; this.group.add(mesh); // before the plants, which it hides
  }

  frame(look: Look) { this.group.visible = Math.hypot(look.focus.x - MIDDLE.x - this.by.x, look.focus.z - MIDDLE.z - this.by.z) < WIDE + Math.hypot(look.wide, look.tall * 1.6) / 2; }

  /** Clears the stream's bed and the steep earth of a chunk's plants, and adds those that belong here. */
  dress({ data }: Bed, cx: number, cz: number) {
    const { raised } = this.wild, free: number[] = [], index = (kind: PlantKind) => PLANTS.indexOf(kind) * 4, high = (x: number, z: number) => raised!(x, z), pads: { x: number; z: number }[] = [], gone = new Set<number>(), drop = (i: number) => { gone.add(i); free.push(i); };
    for (let i = 0; i < data.length; i += NUMBERS) {
      const x = (cx + data[i]! / 65535) * CHUNK, z = (cz + data[i + 1]! / 65535) * CHUNK, { u, v } = fromFalls(x - this.by.x, z - this.by.z);
      const kind = PLANTS[data[i + 2]! >> 2]!;
      if (kind === 'pad' && Math.abs(u) < 11 && v > 0 && v < 11) { if (pads.some(p => Math.hypot(p.x - x, p.z - z) < PADS_APART)) drop(i); else pads.push({ x, z }); continue; }
      if (Math.abs(u) > 11 || v < -24 || v > 8) continue;
      const beside = besideStream(x - this.by.x, z - this.by.z);
      const steep = Math.hypot(high(x + 0.15, z) - high(x - 0.15, z), high(x, z + 0.15) - high(x, z - 0.15)) / 0.3, up = high(x, z) > 0.03, close = v < 1 && beside < 1.6;
      if ((v < 0 && beside < 0.12) || steep > 1.35 || (kind === 'boulder' && (close || u > BANK.left && u < BANK.right && v < 4))) { drop(i); continue; }
      // Few flowers, so that the water stands clear.
      if (kind !== 'grass' && kind !== 'pad' && kind !== 'lily' && (up || inRock(u, v) || (close && kind !== 'fern' && kind !== 'broad'))) data[i + 2] = index('grass');
      if (data[i + 2]! >> 2 === 0) free.push(i);
    }
    // The list keeps its length, so what is gone lies exactly on a tuft that stays, where nobody sees it.
    if (gone.size) {
      let tuft = 0;
      while (tuft < data.length && (gone.has(tuft) || data[tuft + 2]! >> 2)) tuft += NUMBERS;
      for (const i of gone) if (tuft < data.length) data.copyWithin(i, tuft, tuft + NUMBERS); else data.set([65535, 65535, index('grass'), 0], i);
    }
    PLANTED.forEach(([kind, u, v, color = 0], n) => {
      const { x, z } = this.at(u, v);
      if (Math.floor(x / CHUNK) !== cx || Math.floor(z / CHUNK) !== cz) return;
      const i = free.splice(Math.floor(free.length / 5), 1)[0];
      if (i !== undefined) data.set([(x / CHUNK - cx) * 65535, (z / CHUNK - cz) * 65535, index(kind) + color, 9000 + chance(n, 5, 6) * 50000], i);
    });
  }
  dispose() { this.group.traverse(o => { if (!(o instanceof THREE.Mesh)) return; o.geometry.dispose(); for (const u of ['uFar', 'uPicture', 'uNear']) (o.material.uniforms[u]?.value as THREE.Texture | undefined)?.dispose(); o.material.dispose(); }); }
}
