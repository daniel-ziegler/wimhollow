// Everything that a player can pick: the color of skin, cloak, rim and scarf, and the shape of the hood.
// Picks are saved as places in these lists (rules/features/look.ts), so add new ones at the end only, never in between, and count them in CHOICES there.
import * as THREE from 'three';
import type { Picks } from '../rules/features/look';
import { blended, type Outfit } from './view/explorer';
import { HOOD_IDS, type HoodId } from './view/hoods';

/** The outline of each hood in its button, in a square of 40, around a face at 20, 25. Those whose tip hangs behind are seen a little from the side. */
export const HOOD_LINES: Record<HoodId, string> = {
  pointed: 'M20 3C24 9 33 14 33 25A13 12 0 0 1 7 25C7 14 16 9 20 3Z',
  round: 'M20 11A13.5 13 0 0 1 20 37A13.5 13 0 0 1 20 11Z',
  points: 'M6 4C10 9 15 12 20 12C25 12 30 9 34 4C35 11 33 18 33 25A13 12 0 0 1 7 25C7 18 5 11 6 4Z',
  wide: 'M20 13C31 13 38 18 38 25C38 32 31 37 20 37C9 37 2 32 2 25C2 18 9 13 20 13Z',
  long: 'M18 10C29 7 39 14 37 32C35 27 34 24 32 23C33 32 27 37 19 37A13 12 0 0 1 6 25C6 17 11 12 18 10Z',
  tall: 'M23 1C24 8 33 15 33 25A13 12 0 0 1 7 25C7 15 15 9 17 4C18 2 21 0 23 1Z',
  curl: 'M17 11C23 10 26 7 27 4C31 0 38 3 37 8C36 11 32 11 32 8C31 14 33 19 32 25A13 12 0 0 1 6 25C6 17 10 12 17 11Z',
  ears: 'M12 14A5 5 0 1 1 17 11.5A15 15 0 0 1 23 11.5A5 5 0 1 1 28 14A13 12.5 0 1 1 12 14Z',
};
export interface Skin { name: string; c: number; /** Eyes, cheeks and nose, which go with the skin. */ eye: number; blush: number; nose: number }
const s = (name: string, c: number, eye: number, blush: number, nose: number): Skin => ({ name, c, eye, blush, nose });
export const SKINS: readonly Skin[] = [
  s('Porcelain', 0xf4d3bb, 0x5f3537, 0xee9f90, 0xd99a80), s('Peach', 0xeab690, 0x5f3537, 0xe58a70, 0xcd8562), s('Honey', 0xdb9d6a, 0x5f3537, 0xdc8058, 0xb9744a), s('Amber', 0xc98258, 0x5f3537, 0xd4775c, 0xb06a48),
  s('Chestnut', 0xa8673f, 0x43212a, 0xc05f48, 0x874a2e), s('Umber', 0x854f33, 0x2e1620, 0xa84f40, 0x673822), s('Cocoa', 0x683c2a, 0x1e0e18, 0x8f4238, 0x4d291d), s('Espresso', 0x4f2d25, 0x130910, 0x7c3a36, 0x381d19),
  // From another world.
  s('Fern', 0x9cc07a, 0x34462f, 0xd99a72, 0x7ba05c), s('Sea glass', 0x82cfba, 0x24484f, 0xe59ba6, 0x5fae9c), s('Moonlit', 0x93b9ea, 0x2f3568, 0xc795dc, 0x7199d0), s('Lilac', 0xb9a0e6, 0x43306a, 0xe58fc0, 0x9a80cc),
  s('Foxglove', 0xe58fb8, 0x632a52, 0xd4588c, 0xc56f9b), s('Deep water', 0x4d79b4, 0x161c40, 0x8d72c8, 0x385f97), s('Nightshade', 0x73529a, 0x1f1238, 0xb8589e, 0x593c7d), s('Moonstone', 0xc3cbd2, 0x3d4058, 0xd9a3b4, 0xa2abb8)];
export interface Cloth { name: string; c: number | null }
const list = (text: string): Cloth[] => text.split(',').map(t => { const [name, c] = t.trim().split(':'); return { name: name!, c: c ? parseInt(c, 16) : null }; });
/** Has all twelve cloak colors that the game gives out today. */
const CLOTHS = 'Coral:f0634a, Tangerine:e07f3c, Sunflower:f2b63d, Cream:e6d9ba, New leaf:a3c763, Fern:3a8152, Sea glass:59b3a4, Lagoon:2f7f83, River:3f74b8, Sky:8fb6e6, Violet:6d63c6, Slate:5a547a, Midnight:2e2d55, Plum:6d4078, Berry:8f3352, Blossom:eda0bd';
export const CLOAKS = list(CLOTHS), SCARVES = list(CLOTHS);
/** Without a color, the rim takes the cloak's own, mixed with gold. That is how it is in the game. */
export const RIMS = list('Blends with the cloak, Butter:ffdf86, Sunflower:f2b63d, Copper:b8743c, Ivory:fbf3dc, Silver:b9c3cf, New leaf:a3c763, Fern:3a8152, Sea glass:59b3a4, River:3f74b8, Lilac:b9a0e6, Violet:6d63c6, Blossom:eda0bd, Coral:f0634a, Berry:8f3352, Midnight:2e2d55');

/** The cloak, rim or whatever else a pick stands for. A rim without a color goes with the cloak. */
export const colorsOf = ({ skin, cloak, rim, scarf }: Picks) => { const main = CLOAKS[cloak]!.c!; return { skin: SKINS[skin]!.c, cloak: main, rim: RIMS[rim]!.c ?? blended(main), scarf: SCARVES[scarf]!.c! }; };
/** How someone with these picks is drawn. */
export function outfitFrom(picks: Picks): Outfit {
  const { eye, blush, nose } = SKINS[picks.skin]!, colors = colorsOf(picks), ends = new THREE.Color(colors.scarf), { h, s: rich, l } = ends.getHSL({ h: 0, s: 0, l: 0 });
  return { ...colors, ends: ends.setHSL(h, rich, l * 0.74).getHex(), eye, blush, nose, hood: HOOD_IDS[picks.hood]! };
}
