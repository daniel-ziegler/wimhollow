// The picture of each buff from food, for the round signs by your health. Simple shapes with the same dark edge as the heart and the energy beside them.
import type { BuffId } from '../../rules/food';

const INK = '#1d1830';
const shape = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
const line = (d: string, color: string, wide = 3) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** A line with the dark edge around it. */
const cord = (d: string, color: string, wide = 4) => line(d, INK, wide + 5) + line(d, color, wide);
const HEART = 'M24 41C10 32 5 25 5 17.5 5 11 9.500 7 15 7c4 0 7 2.200 9 5.500C26 9.200 29 7 33 7c5.500 0 10 4 10 10.500C43 25 38 32 24 41Z';
const SPARK = (x: number, y: number, r: number) => `M${x} ${y - r}C${x + r * 0.2} ${y - r * 0.3} ${x + r * 0.3} ${y - r * 0.2} ${x + r} ${y}C${x + r * 0.3} ${y + r * 0.2} ${x + r * 0.2} ${y + r * 0.3} ${x} ${y + r}C${x - r * 0.2} ${y + r * 0.3} ${x - r * 0.3} ${y + r * 0.2} ${x - r} ${y}C${x - r * 0.3} ${y - r * 0.2} ${x - r * 0.2} ${y - r * 0.3} ${x} ${y - r}Z`;

const SIGNS: Record<BuffId | 'heals', string> = {
  // Health that comes back: a cross. More of all healing: a leaf with a cross.
  heals: shape('M18 6h12v12h12v12H30v12H18V30H6V18h12Z', '#8fd86a') + line('M22 11h4', '#e6fbd0'),
  // A green heart that beats: health comes back by itself.
  rests: shape(HEART, '#8fd86a') + line('M11 24h7l4-8 5 14 4-6h6', '#fff8e4', 3.6),
  mends: shape('M41 6C20 5 7 14 7 28c0 8 5 13 12 13C33 41 42 28 41 6Z', '#7fcf6a') + line('M9 42c5-10 11-17 19-22', INK, 3) + shape('M28 24h5v5h5v5h-5v5h-5v-5h-5v-5h5Z', '#fff8e4', 'transform="translate(-2 2)"'),
  // An eye with a spark in it.
  shows: shape('M3 24C10 12 17 8 24 8s14 4 21 16C38 36 31 40 24 40S10 36 3 24Z', '#fff8e4') + `<circle cx="24" cy="24" r="10.500" fill="#4bb6a6" stroke="${INK}" stroke-width="3"/><path d="${SPARK(24, 24, 7.5)}" fill="#ffe27a"/>`,
  armor: shape('M24 4c6 4 11 5.500 17 6v13c0 11-7 17-17 21C14 40 7 34 7 23V10c6-.5 11-2 17-6Z', '#8fb4d8') + line('M24 11v25', '#dcebf8', 3.4) + line('M14 22h20', '#dcebf8', 3.4),
  // A star that bursts.
  crits: shape('M24 3l5 12 12-4-5 11 9 8-12 2 1 13-10-8-10 8 1-13-12-2 9-8L7 11l12 4Z', '#ffb23f') + `<circle cx="24" cy="25" r="5.500" fill="#fff6cf"/>`,
  hearts: shape(HEART, '#f0634a') + shape('M21 14h6v5h5v6h-5v5h-6v-5h-5v-6h5Z', '#fff8e4'),
  // A lantern.
  leads: cord('M17 11c0-9 14-9 14 0', '#d9a04c', 2.6) + shape('M13 12h22l4 14-6 15H15L9 26Z', '#ffc94d') + line('M20 13l-3 13 4 14M28 13l3 13-4 14', '#c9762f', 2.4) + shape('M12 10h24v4H12ZM15 39h18v4H15Z', '#8a5a3a'),
  // A cap that shines.
  glows: line('M24 2v4M7 8l3 3M41 8l-3 3M2 23h3M43 23h3', '#a8fbe0', 3) + shape('M19 27h10l2 14c-4 3-10 3-14 0Z', '#fff8e4') + shape('M7 28C7 17 14 10 24 10s17 7 17 18c-8 4-26 4-34 0Z', '#4fd6b4') + `<circle cx="18" cy="20" r="3" fill="#d8fff2"/><circle cx="29" cy="17" r="2.400" fill="#d8fff2"/><circle cx="32" cy="24" r="2.400" fill="#d8fff2"/>`,
  // A clover.
  luck: cord('M25 25c1 8 3 13 8 17', '#5fa04a', 3) + [[24, 13], [13, 23], [35, 23]].map(([x, y]) => shape(`M${x} ${y! + 9}c-9-3-11-9-9-13 2-4 7-4 9 0 2-4 7-4 9 0 2 4 0 10-9 13Z`, '#7fd06a')).join('') + `<circle cx="24" cy="24" r="3" fill="#e6fbd0"/>`,
  // The drop of spirit energy, rising.
  flow: shape('M24 3c8 11 14 17 14 25a14 14 0 0 1-28 0C10 20 16 14 24 3Z', '#4aa8ff') + line('M17 30l7-7 7 7M17 37l7-7 7 7', '#eaf6ff', 3.4),
  // A closed eye.
  hides: cord('M6 20c9 13 27 13 36 0', '#c9b8f4', 4.4) + cord('M12 28l-4 7M24 31v8M36 28l4 7', '#c9b8f4', 3.2),
  // A moon that holds a heart.
  saves: shape('M33 5A20 20 0 1 0 43 32 16 16 0 0 1 33 5Z', '#fff0b8') + shape('M33 33c-6-4-8-7-8-10 0-5 6-6 8-2 2-4 8-3 8 2 0 3-2 6-8 10Z', '#f0634a'),
  // A flame with a blade in it.
  strikes: shape('M25 3c2 8 14 13 14 26a15 15 0 0 1-30 0c0-7 4-10 6-15 2 2 3 4 4 6 3-5 5-10 6-17Z', '#f0634a') + shape('M24 18l5 7-2 14h-6l-2-14Z', '#fff8e4'),
  // A heart that cracks and burns.
  rages: shape(HEART, '#a3304e') + shape('M25 12l-6 10 7 4-5 11 12-14-7-4 4-7Z', '#ffd23f'),
  // Two blades of wind.
  quick: cord('M6 40 31 11', '#fff8e4', 5) + cord('M18 43 42 16', '#ffd86a', 5) + line('M5 17h9M3 25h7', '#a8e6ff', 3),
  // A foot that flies.
  dash: shape('M22 8h11v18l9 5c3 2 3 8 0 8H20c-3 0-4-2-3-5l5-11Z', '#f3a86a') + line('M4 14h11M2 23h11M5 32h8', '#a8e6ff', 3.4),
  stars: shape('M24 4l5.500 13.500L44 18.500 33 28l3.500 14.500L24 34.500 11.500 42.500 15 28 4 18.500l14.500-1Z', '#ffd23f') + line('M17 22l5-7', '#fffbe0', 3.4),
  // A golden moon.
  bounty: shape('M31 5A20 20 0 1 0 43 31 15.500 15.500 0 0 1 31 5Z', '#ffc94d') + line('M12 27a13 13 0 0 0 9 11', '#fff3c0', 3.2) + `<path d="${SPARK(37, 14, 6.5)}" fill="#fffbe0"/>`,
  // A bee.
  bee: shape('M20 19c-8-12-17-8-13 0 2 4 8 5 13 3ZM26 19c8-12 17-8 13 0-2 4-8 5-13 3Z', '#e6f6ff') + shape('M23 17c9 0 14 5 14 12s-5 12-14 12S9 36 9 29s5-12 14-12Z', '#ffc93d') + line('M18 18c-2 7-2 15 0 22M26 18c2 7 2 15 0 22', '#4a2f2a', 4),
  // Two feet of wind, one after the other.
  leaps: cord('M7 12l11 12L7 36', '#a8e6ff', 5) + cord('M24 12l11 12-11 12', '#fff8e4', 5),
  // An acorn in its cap.
  shell: shape('M10 21h28c0 11-6 19-14 23C16 40 10 32 10 21Z', '#f0b45c') + line('M17 26c1 5 3 8 6 11', '#ffe2a8', 3.2) + shape('M6 21c0-9 8-13 18-13s18 4 18 13c-9 3-27 3-36 0Z', '#a3683c') + cord('M24 8c0-3 1-4 3-5', '#a3683c', 2.6) + line('M14 17l4-4M23 17l4-4M32 17l3-3', '#d99a62', 2.6),
  // The head of a magpie.
  magpie: shape('M30 20 46 25 30 30Z', '#ffc94d') + shape('M6 42c0-8 1-12 3-16C10 13 17 6 24 6c8 0 13 6 13 14 0 9-6 13-10 15l-2 7Z', '#3d3a6b') + shape('M13 42c0-7 4-11 11-9l3 2-2 7Z', '#fff8e4') + `<circle cx="26" cy="18" r="4" fill="#fff8e4"/><circle cx="27" cy="18" r="2.6" fill="#2a1a1c"/>` + line('M13 21c1-4 3-7 6-9', '#5fc2c4', 3),
  // A sausage that smells good.
  lures: line('M17 13c-4-4 3-5 0-10M27 12c-4-4 3-5 0-10', '#ffd9a8', 3.2) + shape('M7 25c-4-6 4-11 9-6 6 6 14 8 21 5 7-2 9 6 3 10-11 7-26 2-33-9Z', '#e2714a') + line('M15 25l4-4M22 30l3-5M30 31l1-5', '#8f2f2c', 3),
  // An egg in a whirl.
  whirls: cord('M9 36C-2 20 12 4 27 6c13 2 18 15 12 25-5 8-17 9-21 2', '#fff8e4', 4) + shape('M24 13c5 0 9 6 9 11a9 8 0 0 1-18 0c0-5 4-11 9-11Z', '#ffcf3f') + line('M20 21c1-2 2-3 4-3', '#fffbe0', 3),
  // A shield of wool.
  softens: shape('M13 38c-8 0-11-9-5-13-3-7 5-13 11-9 4-8 16-6 17 2 8 0 10 11 3 14 0 6-8 9-12 5-3 4-10 5-14 1Z', '#f3efff') + line('M18 27c1-4 7-4 7 0 0 3-4 3-4 1M29 30c1-3 6-3 6 0', '#b3aadb', 3),
  // A mountain.
  steady: shape('M3 41 18 11l7 11 5-7 15 26Z', '#9aa6c4') + shape('M18 11l7 11-4 3-4-4-4 3-2-1Z', '#fffdf4'),
};
export const buffSign = (id: BuffId | 'heals') => `<svg viewBox="0 0 48 48" aria-hidden="true">${SIGNS[id]}</svg>`;

/** What a buff is called, in two words at most. */
export const BUFF_NAMES: Record<BuffId | 'heals', string> = {
  heals: 'Healing', rests: 'Quick recovery', mends: 'Better healing', shows: 'Finder’s eye', armor: 'Tough skin', crits: 'Lucky strikes', hearts: 'More health', leads: 'Guiding light', glows: 'Glow', luck: 'Luck',
  flow: 'Quick spirit', hides: 'Stealth', saves: 'Second chance', strikes: 'Strength', rages: 'Rage', quick: 'Quick hands', dash: 'Quick feet', steady: 'Sure footing', stars: 'Little stars', bee: 'Busy bee', bounty: 'Harvest moon', leaps: 'Double dash', shell: 'Nutshell', magpie: 'Magpie', lures: 'Tasty smell', whirls: 'Whirly hits', softens: 'Soft wool',
};
