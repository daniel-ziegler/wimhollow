// The colors of traits, and creatures in them. A creature keeps its shape, its face and its lights and darks, and only its coat changes.
import * as THREE from 'three';
import type { ImpKind } from '../../../rules/features/kinds';
import { traitsOf, type TraitId } from '../../../rules/features/kinds/ranks';
import { recolor } from '../fused';
import type { Figure } from './figures';

/** coat: what the coat turns to. star: the same, bright enough for a small mark. much: how far the coat turns. */
export const TRAIT_COLORS: Readonly<Record<TraitId, { coat: number; star: number; much: number }>> = {
  beefy: { coat: 0xa85c28, star: 0xff9a3c, much: 0.85 },
  aggressive: { coat: 0xd8342f, star: 0xff4b42, much: 0.88 },
  deadly: { coat: 0x3a2350, star: 0xa667e8, much: 0.88 },
  nimble: { coat: 0x1fa7a0, star: 0x3fe0d0, much: 0.85 },
  stubborn: { coat: 0x7f8c84, star: 0xc3cec4, much: 0.9 },
};

type Hsl = { h: number; s: number; l: number };
const c = new THREE.Color(), hsl: Hsl = { h: 0, s: 0, l: 0 };
const far = (a: number, b: number) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); };
/** Bones, teeth and other pale or nearly black parts stay as they are. */
const stays = ({ s, l }: Hsl) => l > 0.86 || l < 0.1 || s < 0.06;

type Group = Hsl & { much: number };
/** How far apart two colors are that change on their own: by hue, and then more finely for a creature that is all one hue. */
const FINE: readonly (readonly [hue: number, light: number])[] = [[0.075, 1], [0.03, 0.12], [0.02, 0.06]];
const near = (a: Hsl, b: Hsl, [hue, light]: readonly [number, number]) => far(a.h, b.h) < hue && Math.abs(a.l - b.l) < light;
/** The main colors of a creature, the largest first, and at least as many as it has traits where that is possible. Each kind has them worked out once. */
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

/** Puts a figure that was just made in the colors of its traits. With more than one, each takes one of the creature's own colors. Do it before anything grows on it, and before `fuse`. */
export function coatFor(kind: ImpKind, rank: number, figure: Figure) {
  const traits = traitsOf(rank), faces = new Set<THREE.Object3D>(), meshes: THREE.Mesh[] = [];
  if (!traits.length) return;
  for (const face of figure.bare ?? []) face.traverse(o => faces.add(o));
  figure.group.traverse(o => { if (o instanceof THREE.Mesh && !faces.has(o) && o.geometry.hasAttribute('color')) meshes.push(o); });
  const main = mainOf(kind, traits.length, new Set(meshes.map(m => m.geometry)));
  const coats = traits.map(t => ({ ...new THREE.Color(TRAIT_COLORS[t].coat).getHSL({ h: 0, s: 0, l: 0 }), much: TRAIT_COLORS[t].much }));
  const paint = (color: THREE.Color) => {
    color.getHSL(hsl);
    if (stays(hsl)) return;
    const which = main.groups.findIndex(g => near(g, hsl, main.fine)), coat = coats[Math.max(0, which) % coats.length]!, { h, s, l } = hsl;
    // Its own lights and darks go on around the new color.
    const to = new THREE.Color().setHSL(coat.h, coat.s * (0.75 + 0.25 * s), Math.min(0.85, Math.max(0.08, coat.l + (l - 0.42) * 0.7)));
    color.setHSL(h, s, l).lerp(to, coat.much);
  };
  for (const mesh of meshes) mesh.geometry = recolor(mesh.geometry, `${kind} ${traits.join()}`, paint);
}
