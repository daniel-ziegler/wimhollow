// The colors of enemies on the ladder: every kind stays in its own family of colors from step to step, so that it is still known at a glance.
// A creature keeps its shape, its face and its lights and darks, and only its coat changes.
import * as THREE from 'three';
import type { ImpKind } from '../../../rules/features/kinds';
import { tierOf, type TierId } from '../../../rules/features/kinds/ranks';
import { recolor } from '../fused';
import type { Figure } from './figures';

/** Only some of its colors turn into others, and the rest stay as they are drawn. For a creature that several colors make what it is. */
type Swaps = { readonly swaps: readonly (readonly [from: number, to: number])[] };
const only = (...swaps: Swaps['swaps']): Swaps => ({ swaps });
/** One color for the whole coat, or two that take turns over the creature's own main colors, the largest first. white: what is white on it, such as snow. A Grunt has the colors it is drawn in. */
type Coat = readonly [main: number, second?: number, white?: number];
export const COATS: { readonly [K in ImpKind]: { readonly [T in Exclude<TierId, 'grunt'>]: Coat | Swaps } } = {
  // Thistles and leaves, then thorns and embers.
  imp: { scrapper: [0x6f9a34], veteran: [0x2f7fc4], elite: [0xd8342f], master: [0x6a35b0, 0xe08a2c], champion: [0x2c2040, 0xf0b63a] },
  cub: { scrapper: only([0xf7c040, 0xf2b04a], [0xd4682a, 0xb8562a], [0xf0962f, 0xe0852c]), veteran: only([0xf7c040, 0xf0964a], [0xd4682a, 0xa8402a], [0xf0962f, 0xd8652a]), elite: only([0xf7c040, 0xe8683e], [0xd4682a, 0x7c2236], [0xf0962f, 0xb0333a]), master: only([0xf7c040, 0xfff0cc], [0xd4682a, 0xe08a2a], [0xf0962f, 0xf6c050]), champion: only([0xf7c040, 0x6a3440], [0xd4682a, 0x3c1a30], [0xf0962f, 0x7a2436]) },
  thistlurk: { scrapper: [0x4f8a43, 0xffa830], veteran: [0x437a46, 0xf06a30], elite: [0x3f6a4a, 0xe03a5a], master: [0x3a5a4c, 0xc05ad0], champion: [0x2c4a44, 0xf0509a] },
  hive: { scrapper: only([0xd9952f, 0xd0843a]), veteran: only([0xd9952f, 0xb86a2c]), elite: only([0xd9952f, 0x9c4e28]), master: only([0xd9952f, 0x7a3c28]), champion: only([0xd9952f, 0x4c2a24]) },
  // Mushrooms: spotted, poisonous, glowing.
  totter: { scrapper: only([0x4c9d90, 0x9a5a34], [0xdfaa50, 0xb87848], [0xd66f5e, 0x8a4a34]), veteran: only([0x4c9d90, 0xd8862a], [0xdfaa50, 0xe8a03a], [0xd66f5e, 0xc8641e]), elite: only([0x4c9d90, 0xd03a30], [0xdfaa50, 0xe0523a], [0xd66f5e, 0xb82834]), master: only([0x4c9d90, 0x7a3a9a], [0xdfaa50, 0x9a50b8], [0xd66f5e, 0x5e2e8a]), champion: only([0x4c9d90, 0x2a2c54], [0xdfaa50, 0x3a3a70], [0xd66f5e, 0x23244a]) },
  whirl: { scrapper: [0xe0a040], veteran: [0xe07a3a, 0xf0b070], elite: [0xc85a30, 0xf0a060], master: [0x8a4a5a, 0xf0a070], champion: [0x3a3038, 0x8a5040] },
  bellstilt: { scrapper: only([0x8fd0ec, 0x5aa8e0], [0x4f9ccb, 0x2f78b8]), veteran: only([0x8fd0ec, 0x3a78d8], [0x4f9ccb, 0x2450a0]), elite: only([0x8fd0ec, 0x4a50c8], [0x4f9ccb, 0x2f3090]), master: only([0x8fd0ec, 0xd4dcf8], [0x4f9ccb, 0x8a90d0]), champion: only([0x8fd0ec, 0x30346e], [0x4f9ccb, 0xf0d860]) },
  // Snow, ore, lava and storms.
  fleecer: { scrapper: only([0xfff0d6, 0xfff0d6], [0xc9566f, 0xd0604a], [0x5aa79b, 0x5aa79b], [0xf6ecd6, 0xf6ecd6]), veteran: only([0xfff0d6, 0xfff0d6], [0xc9566f, 0xc8384a], [0x5aa79b, 0x3f8f94], [0xf6ecd6, 0xf6ecd6]), elite: only([0xfff0d6, 0xfff0d6], [0xc9566f, 0xb02c5c], [0x5aa79b, 0x2f7f83], [0xf6ecd6, 0xf6ecd6]), master: only([0xfff0d6, 0xfdeee8], [0xc9566f, 0x8a3a90], [0x5aa79b, 0x5a4a90], [0xf6ecd6, 0xf6ecf0]), champion: only([0xfff0d6, 0x5a5070], [0xc9566f, 0xe0484a], [0x5aa79b, 0xe8963a], [0xf6ecd6, 0x4e4860]) },
  oompaw: { scrapper: only([0x9a6bb0, 0x9a5aa8], [0xf5913a, 0xf5b03a]), veteran: only([0x9a6bb0, 0x8a48a8], [0xf5913a, 0xf5803a]), elite: only([0x9a6bb0, 0x7238a0], [0xf5913a, 0xf0603a]), master: only([0x9a6bb0, 0x52349a], [0xf5913a, 0xf07ab0]), champion: only([0x9a6bb0, 0x38224e], [0xf5913a, 0xe8483a]) },
  moletain: { scrapper: only([0x8d96ab, 0x868fa6], [0xa2a5b4, 0x9ca0b0], [0x737d99, 0x6c7692], [0x7fae58, 0x74a54e]), veteran: only([0x8d96ab, 0x7c859e], [0xa2a5b4, 0x959aac], [0x737d99, 0x646e8a], [0x7fae58, 0x689a4c]), elite: only([0x8d96ab, 0x6e7792], [0xa2a5b4, 0x8a91a6], [0x737d99, 0x58627e], [0x7fae58, 0x5a8f5a]), master: only([0x8d96ab, 0x606886], [0xa2a5b4, 0x7d84a0], [0x737d99, 0x4b5474], [0x7fae58, 0x4f8468]), champion: only([0x8d96ab, 0x4e485c], [0xa2a5b4, 0x6a6076], [0x737d99, 0x3c364a], [0x7fae58, 0x7a3a34], [0xf4f8fb, 0x6a6076], [0x3d7a66, 0x2a2228], [0x4b8c72, 0x352b33]) },
  // The mane stays white, and the lion under it goes from sand to dusk.
  clockmane: { scrapper: only([0xd9a05c, 0xd08a48], [0xb5773f, 0xa8642f]), veteran: only([0xd9a05c, 0xc46a3a], [0xb5773f, 0x964428]), elite: only([0xd9a05c, 0xa8443a], [0xb5773f, 0x742a34]), master: only([0xd9a05c, 0x7a4a8a], [0xb5773f, 0x52306a]), champion: only([0xd9a05c, 0x40304e], [0xb5773f, 0x281e38]) },
  huffball: { scrapper: only([0xe3c08e, 0xe0a868], [0x9a6fb0, 0x9a5aa0]), veteran: only([0xe3c08e, 0xe08a58], [0x9a6fb0, 0x9a3f80]), elite: only([0xe3c08e, 0xd0585a], [0x9a6fb0, 0x7a2458]), master: only([0xe3c08e, 0x7a5ab0], [0x9a6fb0, 0x3f8f9a]), champion: only([0xe3c08e, 0x3e3658], [0x9a6fb0, 0xd0503a]) },
  // Violet, then the other stones: blue, teal, pink and fire.
  prismhorn: {
    scrapper: only([0xa183ea, 0x8a86ee], [0xb79cf4, 0xa09cf6], [0x8b70dc, 0x7470da], [0x7a5fd0, 0x5f63d0]), veteran: only([0xa183ea, 0x5c9cf0], [0xb79cf4, 0x7cb4fa], [0x8b70dc, 0x4a86de], [0x7a5fd0, 0x3a6fd0]), elite: only([0xa183ea, 0x35bccc], [0xb79cf4, 0x5ad4dc], [0x8b70dc, 0x26a2b6], [0x7a5fd0, 0x1c8a9e], [0x8b90a6, 0x68708e]),
    master: only([0xa183ea, 0xf07ab8], [0xb79cf4, 0xfa98cc], [0x8b70dc, 0xdc62a4], [0x7a5fd0, 0xc04a90], [0x8b90a6, 0x565c80]), champion: only([0xa183ea, 0xf0803a], [0xb79cf4, 0xffa052], [0x8b70dc, 0xdc642e], [0x7a5fd0, 0xc0482a], [0x8b90a6, 0x443f56]),
  },
  // From brown to old, dark and burnt wood. Its back stays pale.
  barkguard: { scrapper: only([0x8a5f42, 0x8a5838], [0x9c6c48, 0xa8683c]), veteran: only([0x8a5f42, 0x7c4a34], [0x9c6c48, 0x9a5238]), elite: only([0x8a5f42, 0x6e3a34], [0x9c6c48, 0x8c4038], [0x6a4632, 0x542a2a]), master: only([0xdca873, 0xd09a80], [0x8a5f42, 0x54405a], [0x9c6c48, 0x6c4e70], [0x6a4632, 0x3c2c44]), champion: only([0xdca873, 0xb88a78], [0x8a5f42, 0x3c3238], [0x9c6c48, 0x544248], [0x6a4632, 0x2a2228], [0x5a3a2c, 0xd08a3a]) },
  netter: { scrapper: [0x3f9a8a], veteran: [0x2f8a90], elite: [0x2a7096], master: [0x2f4f9a], champion: [0x24304e] },
  // Its leaves turn, and the blossom only on the last two.
  mender: { scrapper: only([0x3f8a4c, 0x9a8a2c], [0x86bf5a, 0xd0b840]), veteran: only([0x3f8a4c, 0x2a7f96], [0x86bf5a, 0x5fc0c8]), elite: only([0x3f8a4c, 0xb0343f], [0x86bf5a, 0xe8704a]), master: only([0x3f8a4c, 0x6a35a0], [0x86bf5a, 0xb070d8], [0xf4bd3f, 0xf59a5a]), champion: only([0x3f8a4c, 0x2c2444], [0x86bf5a, 0x5a4a86], [0xf4bd3f, 0xf0a03a]) },
  drizzlepot: { scrapper: only([0x7fb24f, 0x5fae6a]), veteran: only([0x7fb24f, 0x3f9a8a], [0x94c45a, 0x5fb59a]), elite: only([0x7fb24f, 0xc8486a], [0x94c45a, 0xe0707a], [0xd9527a, 0xf2b63d]), master: only([0x7fb24f, 0x7a48a8], [0x94c45a, 0x9a68c8], [0xd9527a, 0xf0a03c]), champion: only([0x7fb24f, 0x33304e], [0x94c45a, 0x4a4470], [0xd9527a, 0xf0b63a]) },
  sipcap: { scrapper: only([0x9c3f72, 0xb0503a], [0xc45c8c, 0xd8784a]), veteran: only([0x9c3f72, 0x3f6aa8], [0xc45c8c, 0x6a9ad0]), elite: only([0x9c3f72, 0xc22f3a], [0xc45c8c, 0xf06a50]), master: only([0x9c3f72, 0x5a35a0], [0xc45c8c, 0x9a68d8]), champion: only([0x9c3f72, 0x2c2440], [0xc45c8c, 0xf0b63a]) },
  coddlehen: { scrapper: only([0x7fa3cc, 0x6fb0b8], [0x2f8f8a, 0xd8862a]), veteran: only([0xc3d3e6, 0x9fc0e0], [0x7fa3cc, 0x4a80c0], [0x2f8f8a, 0x6a48a8]), elite: only([0xc3d3e6, 0xe0a0a0], [0x7fa3cc, 0xc8404a], [0x2f8f8a, 0xb02f3a]), master: only([0xc3d3e6, 0xa898d8], [0x7fa3cc, 0x6a48b0], [0x2f8f8a, 0xe08a2c]), champion: only([0xc3d3e6, 0x5a6488], [0x7fa3cc, 0x2c2c4a], [0x2f8f8a, 0xf0b63a]) },
};
/** How far the coat turns to its color. */
const MUCH = 0.88;

type Hsl = { h: number; s: number; l: number };
const c = new THREE.Color(), hsl: Hsl = { h: 0, s: 0, l: 0 };
const far = (a: number, b: number) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); };
/** Bones, teeth and other pale or nearly black parts stay as they are. */
const stays = ({ s, l }: Hsl) => l > 0.86 || l < 0.1 || s < 0.06;

type Group = Hsl & { much: number };
/** How far apart two colors are that change on their own: by hue, and then more finely for a creature that is all one hue. */
const FINE: readonly (readonly [hue: number, light: number])[] = [[0.075, 1], [0.03, 0.12], [0.02, 0.06]];
const near = (a: Hsl, b: Hsl, [hue, light]: readonly [number, number]) => far(a.h, b.h) < hue && Math.abs(a.l - b.l) < light;
/** The main colors of a creature, the largest first, and at least as many as its coat has colors where that is possible. Each kind has them worked out once. */
const mains = new Map<string, { groups: Group[]; fine: readonly [number, number] }>();
function mainOf(kind: ImpKind, count: number, shapes: Iterable<THREE.BufferGeometry>) {
  const key = `${kind} ${count}`, had = mains.get(key);
  if (had) return had;
  const all = [...shapes];
  let out = { groups: [] as Group[], fine: FINE[0]! };
  for (const fine of FINE) {
    const groups: Group[] = [];
    for (const shape of all) {
      const color = shape.getAttribute('color') as THREE.BufferAttribute;
      for (let i = 0; i < color.count; i += 3) {
        c.fromBufferAttribute(color, i).getHSL(hsl);
        if (stays(hsl)) continue;
        const group = groups.find(g => near(g, hsl, fine));
        if (group) group.much++; else groups.push({ ...hsl, much: 1 });
      }
    }
    // Specks don't count.
    const whole = groups.reduce((n, g) => n + g.much, 0);
    out = { groups: groups.sort((a, b) => b.much - a.much), fine };
    if (groups.filter(g => g.much > whole * 0.08).length >= count) break;
  }
  mains.set(key, out);
  return out;
}

/** Turns whatever is close to one of these colors into its new one, with its own lights and darks. */
function swap(meshes: readonly THREE.Mesh[], key: string, swaps: Swaps['swaps']) {
  const hslOf = (color: number) => new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }), all = swaps.map(([from, to]) => ({ from: hslOf(from), to: hslOf(to) }));
  for (const mesh of meshes) mesh.geometry = recolor(mesh.geometry, key, color => {
    color.getHSL(hsl);
    let hit = null, least = 1;
    for (const one of all) { const { h, s, l } = one.from, off = far(h, hsl.h) / 0.035 + Math.abs(l - hsl.l) / 0.8; if (far(h, hsl.h) < 0.035 && Math.abs(s - hsl.s) < 0.35 && Math.abs(l - hsl.l) < 0.2 && (!hit || off < least)) { hit = one; least = off; } }
    if (hit) color.setHSL(hit.to.h, hit.to.s, Math.min(0.92, Math.max(0.05, hit.to.l + (hsl.l - hit.from.l) * 0.8)));
  });
}

/** Puts a figure that was just made in the colors of its step. Do it before anything grows on it, and before `fuse`. */
export function coatFor(kind: ImpKind, rank: number, figure: Figure) {
  const tier = tierOf(rank);
  if (tier === 'grunt') return;
  const faces = new Set<THREE.Object3D>(), meshes: THREE.Mesh[] = [], coat = COATS[kind][tier];
  figure.group.traverse(o => { if (o instanceof THREE.Mesh && !faces.has(o) && o.geometry.hasAttribute('color')) meshes.push(o); });
  if ('swaps' in coat) { swap(meshes, `${kind} ${tier}`, coat.swaps); return; }
  const [main1, main2, white] = coat, colors = main2 === undefined ? [main1] : [main1, main2], snow = white === undefined ? null : new THREE.Color(white);
  for (const face of figure.bare ?? []) face.traverse(o => faces.add(o));
  const main = mainOf(kind, colors.length, new Set(meshes.map(m => m.geometry)));
  const coats = colors.map(color => new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }));
  const paint = (color: THREE.Color) => {
    color.getHSL(hsl);
    if (snow && hsl.l > 0.86) { color.lerp(snow, MUCH); return; }
    if (stays(hsl)) return;
    const which = main.groups.findIndex(g => near(g, hsl, main.fine)), coat = coats[Math.max(0, which) % coats.length]!, { h, s, l } = hsl;
    // Its own lights and darks go on around the new color.
    const to = new THREE.Color().setHSL(coat.h, coat.s * (0.75 + 0.25 * s), Math.min(0.85, Math.max(0.08, coat.l + (l - 0.42) * 0.7)));
    color.setHSL(h, s, l).lerp(to, MUCH);
  };
  for (const mesh of meshes) mesh.geometry = recolor(mesh.geometry, `${kind} ${tier}`, paint);
}
