// The rain chain that stands over a garden plot: two wooden posts with a beam, a flower-shaped bowl on top that catches rain, and a chain of three
// copper bellflowers down to a small basin with a spout for each planter. Each bellflower that is full is one more morning of water.
import * as THREE from 'three';
import { CHAIN_POST } from '../../rules/things';
import { join, put } from './shapes';
import { board, hoop, petal, rings, soft, times, TONES, tube, turned, type Three, type Tones } from './soft';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const COPPER: Tones = [0x96483a, 0xdd8650, 0xffc48c], WATER: Tones = [0x1f7f9c, 0x45b4cc, 0x9fe2ee], STONE: Tones = [0x7d748f, 0xc9bda6, 0xe6d9ba];
/** Heights: the beam, the rim of the bowl on it, the rims of the bellflowers from above, and the basin. */
const BEAM = 2.12;
export const BOWL = { y: 2.49, wide: 0.5 } as const, CUPS = [1.8, 1.45, 1.1] as const, BASIN = 0.66;
const SIDE = CHAIN_POST * Math.SQRT2;

/** A bowl with a rim of petals: `wide` at the rim, `tall`, open on top. */
const flower = (wide: number, tall: number, petals: number, wave: number) => rings(20, petals * 6, (t, a) => {
  // Up the outside, over the rim and down the inside.
  const out = t < 0.55, k = out ? t / 0.55 : (1 - t) / 0.45, open = 0.16 + 0.84 * k ** 1.35, w = k * k * k, petalled = 1 + wave * w * (Math.abs(Math.cos(a * petals / 2)) - 0.5);
  const r = wide * open * petalled * (t === 0 || t === 1 ? 0 : 1) * (out ? 1 : 0.9), y = tall * (k ** 0.8 - 1) + wave * tall * 0.5 * w * (Math.abs(Math.cos(a * petals / 2)) - 0.5) + (out ? 0 : 0.012);
  return V(Math.cos(a) * r, y, Math.sin(a) * r);
});
const inside = (c: { p: THREE.Vector3; n: THREE.Vector3 }) => c.n.y > 0.25;
const disc = (wide: number, y: number) => soft(turned([[0, -0.012], [wide * 0.9, -0.01], [wide, 0], [wide * 0.8, 0.012], [0, 0.016]], 6, 24).translate(0, y, 0), WATER);

/** water: how many of the bellflowers are full, from 0 to 3. */
export function rainChain(water: number): THREE.BufferGeometry {
  const posts = [-1, 1].flatMap(s => [
    soft(put(board(0.13, BEAM, 0.13, 0.03), [s * SIDE, BEAM / 2, 0], [0, Math.PI / 4, 0]), TONES.bark, c => times(c, 0.9 + 0.1 * Math.min(1, c.p.y))),
    soft(put(board(0.25, 0.14, 0.25, 0.04), [s * SIDE, 0.07, 0], [0, Math.PI / 4, 0]), STONE), soft(put(board(0.18, 0.05, 0.18, 0.02), [s * SIDE, 0.4, 0], [0, Math.PI / 4, 0]), STONE),
    // Curved braces, and a teal ribbon where they meet the post.
    soft(tube([[s * SIDE, 1.5, 0], [s * (SIDE - 0.1), 1.8, 0], [s * (SIDE - 0.42), 2.07, 0]], () => 0.035, 10, 8), TONES.wood),
    soft(put(hoop(0.095, 0.026), [s * SIDE, 1.5, 0], [Math.PI / 2, 0, 0]), TONES.teal),
    soft(turned([[0, 0], [0.05, 0.01], [0.06, 0.05], [0.03, 0.09], [0, 0.1]], 6, 12).translate(s * (SIDE + 0.27), BEAM + 0.17, 0), TONES.gold),
  ]);
  const beam = soft(tube([[-SIDE - 0.28, BEAM + 0.15, 0], [-SIDE, BEAM, 0], [-0.6, BEAM + 0.05, 0], [0, BEAM + 0.07, 0], [0.6, BEAM + 0.05, 0], [SIDE, BEAM, 0], [SIDE + 0.28, BEAM + 0.15, 0]], t => 0.075 - 0.02 * Math.abs(t * 2 - 1) ** 3, 26, 10), TONES.wood, c => times(c, 0.95 + 0.08 * Math.sin(c.p.x * 9)));
  const bowl = [
    soft(flower(BOWL.wide, 0.3, 8, 0.24).translate(0, BOWL.y, 0), COPPER, c => { if (inside(c)) times(c, 0.8); }),
    soft(put(hoop(0.12, 0.022), [0, BOWL.y - 0.25, 0], [Math.PI / 2, 0, 0]), TONES.gold),
    ...(water === 3 ? [disc(BOWL.wide * 0.68, BOWL.y - 0.085)] : []),
  ];
  const links: THREE.BufferGeometry[] = [];
  const link = (y: number, turn: number) => links.push(soft(put(hoop(0.034, 0.011).scale(1, 1.5, 1), [0, y, 0], [0, turn, 0]), TONES.gold));
  const ends = [BEAM - 0.02, ...CUPS.map(y => y - 0.17)], tops = [...CUPS.map(y => y - 0.02), BASIN + 0.05];
  ends.forEach((from, i) => { const to = tops[i]!, many = Math.max(2, Math.round((from - to) / 0.075)); for (let k = 0; k <= many; k++) link(from + (to - from) * k / many, k % 2 ? Math.PI / 2 + 0.78 : 0.78); });
  const cups = CUPS.flatMap((y, i) => [
    soft(flower(0.205, 0.22, 5, 0.3).translate(0, y, 0), COPPER, c => { if (inside(c)) times(c, 0.72); }),
    soft(new THREE.SphereGeometry(0.03, 10, 8).translate(0, y - 0.2, 0), TONES.gold),
    // The lowest is the last to run dry.
    ...(CUPS.length - i <= water ? [disc(0.16, y - 0.025)] : []),
  ]);
  const spout = (turn: number) => soft(put(petal({ long: 0.2, wide: 0.12, thick: 0.02, cup: -0.35, tip: 0.8, bend: 0.25 }), [Math.sin(turn) * 0.13, BASIN - 0.035, Math.cos(turn) * 0.13], [1.25, turn, 0]), COPPER);
  const basin = [
    soft(turned([[0, 0.2], [0.09, 0.2], [0.07, 0.28], [0.05, 0.42], [0.075, 0.5], [0, 0.51]], 12, 16), STONE),
    soft(turned([[0, BASIN - 0.17], [0.08, BASIN - 0.16], [0.17, BASIN - 0.08], [0.2, BASIN], [0.18, BASIN + 0.01], [0.15, BASIN - 0.05], [0, BASIN - 0.07]], 16, 24), COPPER, c => { if (inside(c)) times(c, 0.8); }),
    ...[0, 1, 2, 3].map(i => spout(i * Math.PI / 2)), ...(water ? [disc(0.15, BASIN - 0.03)] : []),
  ];
  // Across the screen, from the left corner of the plot to the right one.
  return join([...posts, beam, ...bowl, ...links, ...cups, ...basin]).rotateY(Math.PI / 4);
}
/** Where the water leaves the basin toward each planter, from the middle: as far as this. */
export const SPOUT: Three = [0.3, BASIN - 0.02, 0.3];
