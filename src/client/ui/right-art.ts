// A small picture of what each weapon's right click does, for the round sign beside the weapon's slot and the round button on phones.
// It shows the move and not the weapon, so that nobody takes it for a second weapon. A new right click in rules/clicks.ts needs a line here.
import type { ItemId } from '../../rules/items';
import { css, NIGHT_HIT, NIGHTGLASS } from '../makings/nightglass';

const INK = '#1d1830', STEEL = '#dfe7ee', WOOD = '#b9793f', GREEN = '#6fae4a', PINK = '#ee7fb0', GOLD = '#ffd23f', RED = '#f0634a', TEAL = '#5cc4b4';
/** Whatever is of nightglass. The main colors are lighter than the glass itself, because these signs are dark already. */
const NIGHT = { dash: css(NIGHT_HIT[1]), pale: css(NIGHT_HIT[2]), main: css(NIGHT_HIT[1]), glass: css(NIGHTGLASS.FACET), grip: css(NIGHTGLASS.GRIP), edge: css(NIGHT_HIT[3]) };
const shape = (d: string, fill: string, wide = 3) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${wide}" stroke-linejoin="round" stroke-linecap="round"/>`;
/** Lines of something that moves. */
const dashes = (d: string, color = INK) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round"/>`;
const put = (what: string, x: number, y: number, turn = 0, scale = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})">${what}</g>`;
/** These point up, around their own middle. */
const blade = (fill: string) => shape('M0-20 5-13V7H-5V-13Z', fill) + shape('M-9 7H9V11H-9Z', GOLD) + shape('M-2.5 11H2.5V19H-2.5Z', WOOD);
const arrow = (tip = STEEL) => shape('M-1.8-8H1.8V14H-1.8Z', WOOD, 2.6) + shape('M0-19 7-7H-7Z', tip) + shape('M-6 19V11L0 7 6 11V19L0 15Z', RED, 2.6);
const petal = shape('M0-20C7-15 7-8 0-4-7-8-7-15 0-20Z', PINK, 2.6);
const around = (what: string, many: number, off = 0) => Array.from({ length: many }, (_, i) => put(what, 24, 24, off + i * 360 / many)).join('');
const shield = (fill: string) => shape('M24 4 41 9V23C41 34 33 41 24 45 15 41 7 34 7 23V9Z', fill, 3.4) + `<path d="M24 11 34 14V23C34 30 30 35 24 38Z" fill="#fff" opacity=".35"/>`;

const RIGHT_ART: { readonly [I in ItemId]?: string } = {
  // A leap with the blade ahead.
  thorn_sword: put(blade(GREEN), 29, 25, 62, 0.98) + dashes('M4 13H15M2 22H9M4 41C9 33 13 31 17 31'),
  // An arc that flies out.
  moonsliver: shape('M20 5C39 11 46 30 39 45 36 30 29 18 13 12 14 9 17 6 20 5Z', '#d8f4f1') + dashes('M5 23 13 29M5 36 17 38M17 21 24 27', TEAL),
  // Someone who tumbles over in a high arc, ears down, and the wooden blade that heaved them there.
  greatsword: shape('M45 35C48 18 37 8 20 10L19 21C30 18 38 22 45 35Z', '#f7fff4', 2.4)
    + put(shape('M-7.5-3.5-10.5-14-.5-8ZM7.5-3.5 10.5-14 .5-8Z', '#c9a2f0', 2.4) + `<circle r="9" fill="#a678d8" stroke="${INK}" stroke-width="2.6"/><path d="M-3.4-1V1M3.4-1V1" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>`, 17, 19, -128, 0.98)
    + put(shape('M0-23 6-14V7H-6V-14Z', '#efbd6c', 2.6) + shape('M-9.5 6H9.5V11H-9.5Z', WOOD, 2.6) + shape('M-2.5 11H2.5V18H-2.5Z', '#fff6cf', 2.4), 25, 38.5, 74, 0.88),
  frostfang: dashes('M24 5A19 19 0 0 1 42 29M24 43A19 19 0 0 1 6 19', '#3c7fc0') + dashes('M31 41A19 19 0 0 0 38 37M17 7A19 19 0 0 0 10 11', '#3c7fc0') + put(blade('#a9dcf5'), 24, 24, 45, 0.88),
  // The hook, and the way around that somebody goes on it.
  nightglass_halberd: dashes('M10 38A19 19 0 1 1 40 34M40 34 43 25M40 34 31 33', NIGHT.dash) + put(shape('M-2.5-20H2.5V20H-2.5Z', NIGHT.grip, 2.4) + shape('M2-17C10-17 14-22 15-26 21-15 19-6 15 0 12-6 8-9 2-9Z', NIGHT.pale, 2.6) + shape('M-2-16C-11-18-16-12-14-4-10-9-7-10-2-10Z', NIGHT.glass, 2.4), 22, 28, 28, 0.9),
  harvest_sickle: put(shape('M-13 7C-15-9-2-18 13-13 3-11-5-4-6 7Z', STEEL) + shape('M-13 7H-6V19H-13Z', WOOD), 29, 21, 14) + dashes('M5 14C1 28 9 42 26 43M12 8 9 10'),
  // Two roots that close around something.
  acorn_maul: dashes('M4 41C2 23 9 10 20 12M44 41C46 23 39 10 28 12', INK).replaceAll('3.2', '9.5') + dashes('M4 41C2 23 9 10 20 12M44 41C46 23 39 10 28 12', WOOD).replaceAll('3.2', '4.6') + `<circle cx="24" cy="29" r="7.5" fill="#8d62b8" stroke="${INK}" stroke-width="3"/>`,
  // A high arc forward, and the hammer coming down at its end.
  bellringer: dashes('M4 38C5 20 12 9 21 8') + put(shape('M-3-20H3V-6H-3Z', WOOD, 2.6) + shape('M-13-7H13V7H-13Z', STEEL) + shape('M-13-7H-8V7H-13ZM8-7H13V7H8Z', GOLD, 2.6), 30, 25, 24, 0.95) + dashes('M15 43H42M9 34 13 37M44 34 41 37'),
  // Three arrows side by side, three times.
  willow_bow: [-26, 0, 26].map(a => put(arrow(), 24 + a * 0.52, 25 + Math.abs(a) * 0.12, a, 0.86)).join('') + dashes('M10 44H16M21 44H27M32 44H38'),
  // One long arrow through a row, and what stood beside it comes in.
  emberwood_greatbow: put(arrow(), 24, 24, 45, 1.25) + dashes('M7 20C9 26 13 29 18 29M28 41C28 36 27 33 25 30M18 29 13 24M18 29 11 31M25 30 21 35M25 30 31 33'),
  // Three bolts one way, and a hop the other way.
  emberwood_crossbow: put(arrow(NIGHT.pale), 33, 12, 62, 0.7) + put(arrow(NIGHT.pale), 35, 24, 90, 0.7) + put(arrow(NIGHT.pale), 33, 36, 118, 0.7) + dashes('M20 40C18 27 11 25 6 33M6 33 5 24M6 33 14 32', NIGHT.dash),
  ramhorn_bow: put(arrow(), 10, 17, 180, 0.8) + put(arrow(), 24, 27, 180, 0.8) + put(arrow(), 38, 19, 180, 0.8) + dashes('M4 44H16M31 44H44'),
  bloom_staff: around(petal, 5) + `<circle cx="24" cy="25" r="5.5" fill="${GOLD}" stroke="${INK}" stroke-width="2.8"/>`,
  cloud_staff: around(shape('M-4-13 0-22 4-13Z', GOLD, 2.6), 8) + `<circle cx="24" cy="24" r="9" fill="#fff6cf" stroke="${INK}" stroke-width="3"/>`,
  // Somebody in a shell of light.
  moonwood_lantern: `<circle cx="24" cy="24" r="20" fill="#b9c6ff" stroke="${INK}" stroke-width="3"/><circle cx="24" cy="24" r="15.5" fill="#fff6cf"/>` + shape('M24 36C12 28 10 21 14 17 18 13.5 22 15.5 24 19 26 15.5 30 13.5 34 17 38 21 36 28 24 36Z', RED, 3),
  // Somebody made of dark, and both blades coming out on the other side of them.
  nightglass_daggers: `<circle cx="24" cy="24" r="11" fill="${NIGHT.glass}" stroke="${INK}" stroke-width="3"/>` + dashes('M3 38C8 40 12 38 15 34') + put(blade(NIGHT.pale), 33, 15, 58, 0.62) + put(blade(NIGHT.pale), 35, 32, 122, 0.62),
  edelweiss_spear: [[9, 0.72], [24, 1], [39, 0.72]].map(([x, s]) => put(shape('M-2-4H2V20H-2Z', WOOD, 2.6) + shape('M0-20 6.5-7 0-1-6.5-7Z', STEEL), x!, 24, 0, s!)).join(''),
  // A shield that flies off, and the big one, inside its light, with the way back.
  acorn_shield: put(shield(WOOD), 14, 8, 24, 0.68) + dashes('M3 30H13M2 39H16M6 21H11'),
  silver_shield: `<circle cx="29" cy="20" r="18" fill="#c9f7ff" opacity=".85" stroke="#4fb0ae" stroke-width="2.4"/>` + put(shield(STEEL), 14, 4.5, 0, 0.64) + dashes('M34 42C24 46 13 43 7 34') + shape('M3 40 5 28 15 34Z', INK, 1),
  // It comes down out of a jump, with its face on the ground, and light flies up on both sides.
  nightglass_shield: dashes('M4 34C6 18 13 9 22 8') + put(shield(NIGHT.main), 15, 13, 0, 0.62) + shape('M8 44 3 33 13 39ZM40 44 45 33 35 39Z', NIGHT.edge, 2.4),
  storm_staff: shape('M29 3 9 27H21L17 45 39 19H26Z', GOLD, 3.4),
};
export const rightArt = (item: ItemId): string => `<svg class="right-art" viewBox="0 0 48 48" aria-hidden="true">${RIGHT_ART[item] ?? `<circle cx="24" cy="24" r="12" fill="${TEAL}" stroke="${INK}" stroke-width="3"/>`}</svg>`;
