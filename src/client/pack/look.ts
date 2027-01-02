// How every effect looks and moves, in numbers that the playground can change. The values here are what the build pack shows. Those of fire are the game's own.

/** All of them, in the order that the shaders count them. Alpha 1.0 has only fire, lightning and life, and the others wait for later. */
export const ALL = ['fire', 'lightning', 'frost', 'wind', 'shadow', 'radiance', 'life'] as const;
export type Element = (typeof ALL)[number];

export interface Paint {
  /** Which drawing it uses (KIND in skins.ts), and its place among the element's variations. */
  kind: number; style: number;
  /** From the edge in, then the light around it, the words, and the mark on the ground with its rim. */
  deep: string; middle: string; bright: string; core: string; glow: string; numbers: string; ground: string; rim: string;
  size: number; thick: number; coreSize: number; light: number; flat: number; opacity: number;
  rough: number; grain: number; speed: number; /** How restless the fire is: 1 is the game's own, 0 burns evenly. */ flicker: number; rise: number; swirl: number; amount: number;
  /** How big it is in one move, which `size` doesn't change: the flying slash, the Dandelion Ring's seeds, the acorns, and the jumps from one enemy to the next. */
  slash: number; seeds: number; rain: number; jump: number;
  embers: number; slivers: number; left: number; tall: number; last: number; pool: number;
}
export interface Moves {
  slashFast: number; slashArc: number; ballFast: number; ballTail: number; ringFast: number; lineFast: number; breathLast: number; breathWide: number;
  rainHigh: number; rainFall: number; rainGap: number; orbitFast: number; third: number;
  star: number; number: number; push: number; shake: number; stop: number; react: number; /** How strongly the land answers: grass, flowers, bushes, trees and rocks. 0 is not at all. */ world: number;
}
/** What an effect can be made of: an element, the plain energy of a shield that no pendant reaches, or the pollen of a Seed Pod without an element. */
export type Stuff = Element | 'shield' | 'pollen';
export type Look = Record<Stuff, Paint> & { moves: Moves };

const same = { size: 1, thick: 1, coreSize: 1, light: 0.8, flat: 0.8, opacity: 1, rough: 1, grain: 1, speed: 1, flicker: 1, rise: 1, swirl: 1, amount: 1, embers: 0.5, slivers: 6, left: 1, tall: 1, last: 1, pool: 1 };
type Colors = readonly [deep: string, middle: string, bright: string, core: string, glow: string, numbers: string, ground: string, rim: string];
/** Each move is as big as all others, unless it says otherwise. */
const inMoves = (size: number) => ({ slash: size, seeds: size, rain: size, jump: size });
export interface Variation { name: string; says: string; paint: Paint }
const FIRE: Colors = ['#e74827', '#ff8722', '#ffc846', '#fff7c3', '#ff6614', '#ffa53c', '#7d4a2a', '#f0634a'], BOLT: Colors = ['#86b5f4', '#a8f9ff', '#d1ffed', '#ffffff', '#85fdff', '#ebfff9', '#3a2560', '#a17bff'];
const ICE: Colors = ['#3f7cd0', '#7fbef0', '#c8eafb', '#ffffff', '#6fbdff', '#b5e2ff', '#b9e0f6', '#ffffff'];
const DARK: Colors = ['#c14fe0', '#6a2a9c', '#2f1450', '#0c0618', '#7a2fc0', '#dc9cff', '#120a22', '#a63fd0'], LIGHT: Colors = ['#f2a531', '#ffd257', '#fff0a6', '#ffffff', '#ffd980', '#ffe694', '#ffe08a', '#fffbe0'];
/** The last two are the colors of a grudge. */
const ENERGY: Colors = ['#17697c', '#3dbcc4', '#a6f3e8', '#ffffff', '#5fe0dc', '#a6f3e8', '#1d1830', '#f0634a'];
const make = (list: readonly (readonly [name: string, says: string, kind: number, colors: Colors, more: Partial<Paint>])[]): Variation[] => list.map(([name, says, kind, c, more], style) => ({ name, says, paint: { kind, style, deep: c[0], middle: c[1], bright: c[2], core: c[3], glow: c[4], numbers: c[5], ground: c[6], rim: c[7], ...same, ...inMoves(more.size ?? 1), ...more } }));
/** The drawings that life can use. */
export const LIFE = [47, 46, 24, 40, 41, 42, 43, 44, 45] as const;
/** Different directions for each element. The first one is what the build pack shows. */
export const VARIATIONS: Record<Stuff, Variation[]> = {
  fire: make([
    ['Wildfire', 'The game’s own flames.', 0, FIRE, { size: 0.8, thick: 2.5, coreSize: 0.6, light: 1, flat: 0.9, opacity: 0.9, flicker: 0.15 }],
  ]),
  lightning: make([
    ['One bolt', 'A single clean bolt at a time.', 1, BOLT, { size: 0.4, slash: 1.1, seeds: 0.85, rain: 0.85, thick: 2.5, coreSize: 2, light: 0.45, flat: 1, rough: 0.65, grain: 1.5, speed: 1.75, flicker: 0.6, rise: 0.85, swirl: 0.8, amount: 0.7, tall: 1.25, last: 1.35, pool: 0.65, slivers: 4, embers: 0.2 }],
  ]),
  frost: make([
    ['Hard frost', 'Solid ice that grows out of the ground, in cold white powder.', 23, ICE, { size: 0.7, thick: 1.65, coreSize: 0.85, light: 0.45, opacity: 0.7, rough: 0.6, grain: 1.3, speed: 1.6, rise: 1.4, swirl: 0.75, amount: 1.65, left: 1.1, tall: 0.7, last: 0.85, pool: 1.2, slivers: 5, embers: 0 }],
  ]),
  wind: make([
    ['Gale', 'Clear blades of air with leaves that ride on their edge.', 22, ['#9fd8cf', '#d6f5ea', '#f4fffb', '#ffffff', '#d2f7e9', '#dcfbee', '#95e0d2', '#ffffff'], { size: 1.35, thick: 1.75, coreSize: 0.6, light: 0.1, rough: 1.25, grain: 1.1, speed: 1.7, flicker: 1.05, rise: 0.75, amount: 1.2, left: 0.8, tall: 1.3, last: 1.3, pool: 1.2, slivers: 0, embers: 0 }],
  ]),
  shadow: make([
    ['Dark flames', 'Black flames with a violet edge that burn slowly.', 4, DARK, { speed: 0.7, slivers: 4, embers: 0.4 }],
  ]),
  radiance: make([
    ['Halos', 'Fine rings of light that open around each hit.', 19, ['#eda63a', '#ffd257', '#fff0a6', '#ffffff', '#ffd980', '#ffe694', '#ffe08a', '#fffbe0'], { light: 0.5, slivers: 0, embers: 0 }],
    ['Sunlit halos', 'Halos open around each hit, and sunbeams fall on whoever is struck.', 21, ['#eda63a', '#ffd257', '#fff0a6', '#ffffff', '#ffd980', '#ffe694', '#ffe08a', '#fffbe0'], { light: 0.5, slivers: 0, embers: 0.2 }],
    ['Sunbeams', 'The one you have seen, with fewer beams.', 5, LIGHT, { light: 0.5, slivers: 3, embers: 0.3 }],
  ]),
  life: make([
    ['Moonbeam', 'A quiet green flame with soft pulses. It goes on around whoever it reaches, and fireflies fly along.', 47, ['#3fb356', '#86e67a', '#d0ffb4', '#fbfff4', '#7df083', '#b9ffa0', '#3fb356', '#d0ffb4'], { size: 0.6, thick: 1.4, coreSize: 1, light: 0.55, flat: 0.85, opacity: 0.95, rough: 0.9, grain: 0.8, speed: 0.7, flicker: 0.4, rise: 0.6, swirl: 0.75, amount: 0.85, embers: 1.05, slivers: 28, left: 1.1, tall: 2, last: 2.05, pool: 1.15 }],
    ['Fireflies', 'A small swarm of lights that finds its own way and circles around you.', 43, ['#3aae1e', '#83ea3e', '#cbff94', '#f9ffee', '#99ff5a', '#b1ff8a', '#3aae1e', '#cbff94'], { size: 0.6, thick: 1.4, coreSize: 1.2, light: 0.5, flat: 1, opacity: 0.95, rough: 1.2, grain: 0.8, speed: 0.7, flicker: 0.75, rise: 0.6, swirl: 0.75, amount: 0.85, embers: 1.05, slivers: 28, left: 1.1, tall: 2, last: 2.05, pool: 1.15 }],
    ['Firefly beam', 'A swarm of fireflies. A thin beam of light goes along only where it connects two.', 46, ['#1c9440', '#6be24c', '#dcff78', '#ffffe8', '#8cf25e', '#ccff86', '#1c9440', '#dcff78'], { light: 0.75, slivers: 0, embers: 0.6 }],
    ['Living light', 'Smooth green beams that twine, wind around whoever they reach and end in a flower.', 24, ['#0f8a45', '#4fe05c', '#c0ff7a', '#fbffe6', '#4dea6a', '#b4ff8a', '#0f8a45', '#c0ff7a'], { light: 0.55, slivers: 0, embers: 0.35 }],
    ['Leaf swirl', 'No beam at all: a stream of fresh leaves that whirls around whoever it reaches.', 40, ['#1f7a3a', '#4fb648', '#9be04f', '#f0ffc0', '#6fe05a', '#b4ff8a', '#1f7a3a', '#9be04f'], { light: 0.4, slivers: 0, embers: 0.15 }],
    ['Growing vines', 'Real vines that grow over, sprout leaves and hold on.', 41, ['#2a5f34', '#4d9a3a', '#93d24f', '#f3ffc4', '#7fdc5a', '#b4ff8a', '#2a5f34', '#93d24f'], { light: 0.25, slivers: 0, embers: 0 }],
    ['Spring water', 'A clear jet of water that splashes, drips and leaves ripples.', 42, ['#0f8088', '#36c9b4', '#a4f5de', '#f4fffc', '#4fe8cf', '#a8ffe6', '#0f8088', '#a4f5de'], { light: 0.5, slivers: 0, embers: 0.1 }],
    ['Blossoms', 'A thin green shoot that carries petals, and opens in big flowers.', 44, ['#d14f8c', '#ff8fc0', '#ffd0e4', '#fff6fa', '#8df07a', '#b4ff8a', '#d14f8c', '#ffd0e4'], { light: 0.4, slivers: 0, embers: 0.15 }],
    ['Lucky clover', 'Heart-shaped leaves that float up, and a four-leaf clover under your feet.', 45, ['#0f8a4c', '#34cc66', '#a6f79c', '#f6fff0', '#4dea7a', '#b4ff9a', '#0f8a4c', '#a6f79c'], { light: 0.5, slivers: 0, embers: 0.2 }],
  ]),
  pollen: make([
    ['Pollen', 'A thick puff that rolls outward close to the ground and comes apart.', 0, ['#98a350', '#dfdf94', '#fbf5cf', '#ffffff', '#f0eeb0', '#fbf5cf', '#7d8a4a', '#dfdf94'], { size: 0.8, light: 0.45, flat: 1, flicker: 0.6, rough: 1.1, grain: 1.05, slivers: 0, embers: 0 }],
  ]),
  shield: make([
    ['Leaf fan', 'Five leaves of light that fold open.', 31, ENERGY, { light: 0.5, slivers: 6, embers: 0.2 }],
    ['Acorn scales', 'Overlapping scales like the cap of an acorn.', 30, ENERGY, { light: 0.5, slivers: 6, embers: 0.2 }],
    ['Clear bubble', 'Only a bright rim and a glint.', 32, ENERGY, { light: 0.5, slivers: 6, embers: 0.2 }],
  ]),
};
const moves: Moves = { slashFast: 1, slashArc: 1, ballFast: 1, ballTail: 1, ringFast: 1, lineFast: 1, breathLast: 1, breathWide: 1, rainHigh: 1, rainFall: 1, rainGap: 1, orbitFast: 1, third: 1, star: 0.8, number: 1, push: 1, shake: 0, stop: 0, react: 1, world: 1 };
export const ORIGINAL = { ...Object.fromEntries((Object.keys(VARIATIONS) as Stuff[]).map(e => [e, VARIATIONS[e][0]!.paint])), moves } as Look;
export const copy = (l: Look): Look => JSON.parse(JSON.stringify(l)) as Look;
/** What is drawn now. */
export const LOOK = copy(ORIGINAL);
export const wear = (l: Look) => { for (const k of Object.keys(ORIGINAL) as (keyof Look)[]) Object.assign(LOOK[k], l[k]); };
export const hex = (c: string) => parseInt(c.slice(1), 16);
/** How many small things each element throws around, such as sparks, motes, leaves and slivers, where 1 is as many as it was made with. Few on purpose, so that a hit is some clear shapes instead of many small ones. A slider for each is in ?test=feel. */
export const LOOSE: Record<Element, number> = { fire: 0.5, lightning: 0.25, frost: 0.25, wind: 0.25, shadow: 0.25, radiance: 0.25, life: 0.5 };
/** So many of `count`, and by chance one more, so that a small number is right on average. */
export const few = (e: Element | null, count: number): number => { const n = count * (e ? LOOSE[e] : 1); return Math.floor(n) + Number(Math.random() < n % 1); };
