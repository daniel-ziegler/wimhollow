// The colors of enemies on the ladder: every kind has its own for every step, picked for the kind and for where it lives.
// A creature keeps its shape, its face and its lights and darks, and only its coat changes.
import * as THREE from 'three';
import type { ImpKind } from '../../../rules/features/kinds';
import { tierOf, type TierId } from '../../../rules/features/kinds/ranks';
import { recolor } from '../fused';
import type { Figure } from './figures';

/** One color for the whole coat, or two that take turns over the creature's own main colors, the largest first. white: what is white on it, such as snow. A Grunt has the colors it is drawn in. */
type Coat = readonly [main: number, second?: number, white?: number];
export const COATS: { readonly [K in ImpKind]: { readonly [T in Exclude<TierId, 'grunt'>]: Coat } } = {
  // Thistles and leaves, then thorns and embers.
  imp: { scrapper: [0x6f9a34], veteran: [0x2f7fc4], elite: [0xd8342f], master: [0x6a35b0, 0xe08a2c], champion: [0x2c2040, 0xf0b63a] },
  cub: { scrapper: [0xa85a30], veteran: [0xd23a34], elite: [0x1f9a92], master: [0x4b3c9c, 0xe07a9a], champion: [0xd9d4e6, 0xc02a4a] },
  thistlurk: { scrapper: [0x86a83a], veteran: [0x3a2350, 0xb04a9a], elite: [0x2a9ab8], master: [0x3a1a2c, 0xe8443a], champion: [0x1f2a4a, 0x46e0d0] },
  hive: { scrapper: [0xa86a34], veteran: [0xc8502a], elite: [0x6a8a4a], master: [0x7a3a9a, 0xf0a83a], champion: [0x2a2030, 0xf4c13c] },
  // Mushrooms: spotted, poisonous, glowing.
  totter: { scrapper: [0x8a9a3a], veteran: [0xd8862a], elite: [0xd03a44], master: [0x7a3ab0, 0x3fc0b0], champion: [0x26304a, 0xff7ac0] },
  whirl: { scrapper: [0xc8b23a], veteran: [0x1fa7a0], elite: [0xd8342f], master: [0x5a3ab0, 0x8ae04a], champion: [0x2a2a40, 0x5af0e0] },
  bellstilt: { scrapper: [0x4a8ac8], veteran: [0xc85a8a], elite: [0x7f8c84, 0x9ad04a], master: [0xd8642a, 0x5a2a5a], champion: [0x241c38, 0xb06aff] },
  // Snow, ore, lava and storms.
  fleecer: { scrapper: [0xa88a5a], veteran: [0xc8483a], elite: [0x2f8fb0], master: [0x5a3a8a, 0xf0b0c0], champion: [0x2a2a38, 0xe8b84a] },
  oompaw: { scrapper: [0x8a8a5a], veteran: [0x7a8a94, 0xd8a02a], elite: [0xa85c28, 0xd8342f], master: [0x3a6ab0, 0xe8e08a], champion: [0x3a2438, 0xff5a3a] },
  moletain: { scrapper: [0xa8784a, 0xd8a848, 0xf0dcae], veteran: [0x9a4632, 0xd8452e, 0xf0b090], elite: [0x2c6a80, 0x46d0c8, 0xa4ecdf], master: [0x4a3a7a, 0xc07af0, 0xd9b4ff], champion: [0x2a2226, 0xff6a2a, 0xff8a34] },
  netter: { scrapper: [0xc08a3a], veteran: [0x2a9a9a], elite: [0xc83a5a], master: [0x4a3aa0, 0xa0d84a], champion: [0x26283a, 0xe8d070] },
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

/** Puts a figure that was just made in the colors of its step. Do it before anything grows on it, and before `fuse`. */
export function coatFor(kind: ImpKind, rank: number, figure: Figure) {
  const tier = tierOf(rank);
  if (tier === 'grunt') return;
  const faces = new Set<THREE.Object3D>(), meshes: THREE.Mesh[] = [], [main1, main2, white] = COATS[kind][tier], colors = main2 === undefined ? [main1] : [main1, main2], snow = white === undefined ? null : new THREE.Color(white);
  for (const face of figure.bare ?? []) face.traverse(o => faces.add(o));
  figure.group.traverse(o => { if (o instanceof THREE.Mesh && !faces.has(o) && o.geometry.hasAttribute('color')) meshes.push(o); });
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
