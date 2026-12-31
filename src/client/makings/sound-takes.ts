// Other versions of single sounds, to choose from in the sound lab (?test=sound). The first is always the one that the game has.
import type { WeaponName } from '../../rules/features/combat';
import { isFlowing, type Sounding, type Source, type Strike, type Texture } from './sounds';
import { DRY } from './dry-sounds';
import { OWN as WHOLE, YELPS } from './own-sounds';
import { VOICES } from './voices';

export interface Tools {
  /** When it begins, and a little chance for the pitch. */
  t: number; p: number;
  tone(when: number, length: number, from: number, to: number, volume: number, type?: OscillatorType): void;
  hiss(when: number, length: number, from: number, to: number, volume: number, attack?: number): void;
  /** A soft tone that swells and is gone again. */
  hum(when: number, length: number, from: number, to: number, volume: number, rise?: number): void;
  /** Recordings, whose times count from when it begins. */
  play(parts: readonly Sounding[]): void;
}
/** One recording or coded sound: how loud, how much higher, and if they are named from where on it is let through, when it is gone, and how much later it comes. */
type Of = readonly [source: Strike, loud: number, rate: number, more?: { above?: number; below?: number; fades?: number; at?: number }];
export interface Take { id: string; name: string; /** For a sound from parts. */ parts?: (parts: readonly Sounding[]) => Sounding[]; /** For one made in code, in place of it. */ made?: (tools: Tools) => void; /** What a blow has besides its thump, for whatever else this weapon does. */ of?: readonly Of[] }

/** How much of each is in it, next to now. What isn't named stays. */
const mix = (much: Partial<Record<Source, number>>, change: { rate?: number; long?: number; bright?: number } = {}) => (parts: readonly Sounding[]): Sounding[] => parts.map(p => {
  const { rate = 1, long = 1, bright = 1 } = change, loud = p.loud * (much[p.source] ?? 1);
  return isFlowing(p) ? { ...p, loud, rate: p.rate * rate, long: p.long * long, at: p.at * long, bright: p.bright * bright } : { ...p, loud, rate: p.rate * rate, ...(p.fades && { fades: p.fades * long }) };
});
const add = (more: readonly Sounding[], then: (parts: readonly Sounding[]) => Sounding[]) => (parts: readonly Sounding[]) => [...then(parts), ...more];

const SWINGS: readonly Take[] = [
  { id: 'thin', name: 'Thin and sharp', parts: mix({ air: 0.9, ring: 2 }, { rate: 1.35, long: 0.7, bright: 1.7 }) },
  { id: 'broad', name: 'Broad rush of air', parts: mix({ air: 1.3, ring: 0 }, { rate: 0.72, long: 1.3, bright: 0.6 }) },
];
const HITS: readonly Take[] = [
  { id: 'crisp', name: 'Crisp cut', parts: mix({ thump: 0.45, deep: 0.5, punch: 0.6, chop: 1.7, ring: 1.5 }, { rate: 1.1, long: 0.8 }) },
  { id: 'heavy', name: 'Heavy and deep', parts: add([{ layer: 'hit', source: 'deep', at: 0, loud: 0.55, rate: 0.95 }], mix({ thump: 1.3, punch: 1.25, chop: 0.7, ring: 0.35 }, { rate: 0.9 })) },
];
/** The Silver Sword after the first comments on it: a gentler swing of thin metal, and a blade that slices where there was a chop and a punch before. How hard a move strikes shows in the parts it had. */
const SILVER_SWINGS: readonly Take[] = ([
  ['silk', 'Gentle silver swish', [['swish', 0.38, -0.1, 1], ['blade', 0.24, -0.11, 1.1, 2600], ['silver', 0.09, -0.05, 0.9]]],
  ['steel', 'Blade through the air', [['blade', 0.34, -0.12, 1, 900], ['swish', 0.24, -0.1, 1.1], ['silver', 0.1, -0.06, 1]]],
  ['breath', 'Just a soft swish', [['swish', 0.4, -0.1, 0.85]]],
] as const).map(([id, name, of]) => ({ id, name, parts: parts => { const air = parts.find(p => p.source === 'air'), high = air?.rate ?? 1, much = air ? air.loud / 0.6 : 1; return [...parts.filter(p => p.layer === 'element'), ...of.map(([source, loud, at, rate, above]): Sounding => ({ layer: source === 'silver' ? 'tail' : 'swing', source, at, loud: loud * much, rate: rate * high, ...(source === 'silver' && { fades: 0.35 }), ...(above && { above }) }))]; } }));
/** The blow of a sword as one whole sound (own-sounds.ts). Only an element and a little of the enemy come on top. */
const CUT: Take = { id: 'cut', name: 'A quick cut through leaves, with a thump', parts: parts => {
  const strong = Math.max(0, Math.min(1, (1.14 - (parts.find(p => p.source === 'thump')?.rate ?? 1)) / 0.3)), again = parts.filter(p => p.layer === 'hit' && !p.foe).length < 3, heavy = strong > 0.75 && !again;
  return [...parts.filter(p => p.foe || p.layer === 'element').map(p => p.foe ? { ...p, loud: p.loud * 0.3 } : p), one(heavy ? 'hew' : 'sever', again ? 0.8 : heavy ? 3.1 : 1.9 + 0.4 * strong, heavy ? 1 : 1.06 - 0.12 * strong)];
} };
const SILVER_HITS: readonly Take[] = ([CUT] as Take[]).concat(([

  ['silver', 'Slice with a silver ring', 0.22, 0.4, [['slice', 1, 1], ['blade', 0.22, 1.15, 2500], ['silver', 0.32, 1]]],
  ['clean', 'Clean slice, no ring', 0.2, 0.45, [['slice', 1.1, 1.06], ['blade', 0.25, 1.1, 1500]]],
  ['deep', 'Deep slice with weight', 0.95, 0.4, [['slice', 1, 0.86], ['silver', 0.14, 0.85]]],
] as const).map(([id, name, thump, theirs, of]) => ({ id, name, parts: parts => {
  const strong = Math.max(0, Math.min(1, (1.14 - (parts.find(p => p.source === 'thump')?.rate ?? 1)) / 0.3));
  return [...parts.filter(p => p.foe || p.layer === 'element' || p.source === 'thump' || p.source === 'deep').map(p => p.layer === 'element' ? p : { ...p, loud: p.loud * (p.foe ? theirs : thump) }),
    ...of.map(([source, loud, rate, above]): Sounding => ({ layer: source === 'silver' ? 'tail' : 'hit', source, at: source === 'blade' ? 0.01 : 0, loud: loud * (0.85 + 0.35 * strong), rate: rate * (1.06 - 0.2 * strong), ...(source === 'silver' && { fades: 0.35 + 0.5 * strong }), ...(above && { above }) }))];
} })));
/** air: how much of the usual rush of air stays. */
const swings = (id: string, name: string, air: number, ...of: readonly Of[]): Take => ({ id, name, parts: parts => { const wind = parts.find(p => p.source === 'air'), high = wind?.rate ?? 1, much = wind ? wind.loud / 0.6 : 1; return [...parts.flatMap(p => p.layer === 'element' ? [p] : p.source === 'air' && air ? [{ ...p, loud: p.loud * air }] : []), ...of.map(([source, loud, rate, { at = -0.1, ...more } = {}]): Sounding => ({ layer: 'swing', source, at, loud: loud * much, rate: rate * high, ...more }))]; } });
/** thump: how much of the usual thump stays. theirs: how much of what comes off the enemy. */
const hits = (id: string, name: string, thump: number, theirs: number, ...of: readonly Of[]): Take => ({ id, name, of, parts: parts => {
  const strong = Math.max(0, Math.min(1, (1.14 - (parts.find(p => p.source === 'thump')?.rate ?? 1)) / 0.3));
  return [...parts.filter(p => p.foe || p.layer === 'element' || p.source === 'thump' || p.source === 'deep').map(p => p.layer === 'element' ? p : { ...p, loud: p.loud * (p.foe ? theirs : thump) }),
    ...of.map(([source, loud, rate, { at = 0, ...more } = {}]): Sounding => ({ layer: more.fades ? 'tail' : 'hit', source, at, loud: loud * (0.85 + 0.35 * strong), rate: rate * (1.06 - 0.2 * strong), ...more, ...(more.fades && { fades: more.fades * (0.8 + 0.5 * strong) }) }))];
} });
/** What each weapon sounds like by its own material, after a model that hears took nearly all of them for a wooden club on 31 December 2026. */
const OWN: { readonly [W in WeaponName]?: { swing: readonly Take[]; hit: readonly Take[] } } = {
  frostfang: { swing: [swings('edge', 'Broad silver edge', 0.35, ['swish', 0.36, 0.85, { at: -0.14 }], ['blade', 0.22, 0.85, { at: -0.13, above: 900 }]), swings('hush', 'Heavy, without metal', 0.55, ['swish', 0.3, 0.75, { at: -0.14 }])],
    hit: [hits('cleave', 'Large silver blade cleaves', 0.9, 0.4, ['slice', 0.9, 0.86], ['whump', 0.45, 1.05, { fades: 0.2 }], ['plate', 0.38, 0.9]), hits('deep', 'Deep slice, a hard edge', 0.9, 0.4, ['slice', 1, 0.8], ['nick', 0.4, 0.85, { fades: 0.05 }])] },
  nightglass_halberd: { swing: [swings('pole', 'A long pole, low air', 0.25, ['swish', 0.38, 0.74, { at: -0.15 }], ['blade', 0.1, 0.75, { at: -0.13, above: 1800 }]), swings('hush', 'Only heavy air', 0.45, ['swish', 0.32, 0.7, { at: -0.15 }])],
    hit: [hits('glass', 'Black glass bites deep', 0.6, 0.4, ['slice', 0.85, 0.78], ['whump', 0.6, 0.85, { fades: 0.3 }], ['crash', 0.2, 1.3, { fades: 0.2, at: 0.01 }]), hits('axe', 'A heavy axe, a short ring', 0.7, 0.45, ['clack', 0.6, 0.72], ['slice', 0.8, 0.72], ['plate', 0.35, 0.8], ['whump', 0.4, 0.95])] },
  nightglass_daggers: { swing: [swings('flick', 'Two thin blades flick', 0, ['swish', 0.34, 1.4, { at: -0.05, fades: 0.12 }], ['blade', 0.12, 1.4, { at: -0.045, above: 2600, fades: 0.1 }]), swings('soft', 'Only quick air', 0, ['swish', 0.34, 1.25, { at: -0.055, fades: 0.12 }])],
    hit: [hits('slit', 'A quick cut of thin glass', 0.3, 0.4, ['slice', 0.75, 1.35, { fades: 0.14 }], ['nick', 0.28, 1.35, { fades: 0.07 }]), hits('flesh', 'A quick cut, no glass', 0.45, 0.4, ['slice', 0.8, 1.2, { fades: 0.16 }], ['punch', 0.3, 1.4])] },
  moonwood_lantern: { swing: [swings('sway', 'Soft air from the hand', 0, ['swish', 0.55, 0.95, { at: -0.1 }]), swings('soft', 'Only soft air', 0, ['swish', 0.5, 0.9, { at: -0.1 }])],
    hit: [hits('knock', 'A soft knock of hollow wood', 0.45, 0.4, ['poof', 0.45, 0.95], ['knock', 0.5, 0.95]), hits('soft', 'Only a soft push', 0.4, 0.4, ['poof', 0.5, 1], ['knock', 0.25, 1.1])] },
  nightglass_shield: { swing: [swings('push', 'A heavy push of air', 0.5, ['swish', 0.34, 0.68, { at: -0.13 }]), swings('cloth', 'Air, and the weight behind it', 0.35, ['swish', 0.28, 0.72, { at: -0.13 }], ['cloth', 0.25, 0.7, { at: -0.16 }])],
    hit: [hits('slab', 'A slab of black glass', 0.7, 0.4, ['plate', 0.6, 0.78], ['whump', 0.6, 0.82, { fades: 0.3 }], ['crash', 0.14, 1.25, { fades: 0.15, at: 0.01 }]), hits('stone', 'Like heavy stone', 0.7, 0.45, ['clack', 0.7, 0.7], ['pound', 0.5, 0.9, { fades: 0.25 }])] },
  edelweiss_spear: { swing: [swings('thrust', 'Quick thin thrust', 0, ['swish', 0.32, 1.25, { at: -0.06, fades: 0.13 }], ['blade', 0.1, 1.25, { at: -0.05, above: 2600, fades: 0.1 }]), swings('soft', 'Only soft air', 0, ['swish', 0.3, 1.05, { at: -0.08 }])],
    hit: [hits('stab', 'Silver point stabs in', 0.35, 0.4, ['nick', 0.4, 1, { fades: 0.05 }], ['slice', 0.7, 1.2], ['punch', 0.3, 1.2]), hits('pierce', 'Pierces cleanly', 0.45, 0.4, ['slice', 0.85, 1.25])] },
  bellringer: { swing: [swings('mass', 'Slow mass, less air', 0.4, ['swish', 0.26, 0.72, { at: -0.16 }]), swings('hum', 'Mass, and little air', 0.4, ['swish', 0.2, 0.72, { at: -0.16 }])],
    hit: [hits('forge', 'Silver mass, crushing', 0.5, 0.4, ['plate', 1, 0.85], ['whump', 0.6, 0.9, { fades: 0.32 }]), hits('anvil', 'Heavy silver, dead stop', 0.5, 0.4, ['plate', 0.75, 0.9], ['clack', 0.5, 0.7], ['whump', 0.4, 0.9])] },
  silver_shield: { swing: [swings('shove', 'A short push of air', 0.2, ['swish', 0.26, 0.95, { at: -0.08 }]), swings('soft', 'Barely there', 0.35)],
    hit: [hits('bash', 'Silver shield bashes', 0.45, 0.35, ['plate', 0.9, 1.08]), hits('ring', 'Hollow plate, no ring', 0.5, 0.35, ['plate', 0.85, 1.1], ['nick', 0.25, 0.95, { fades: 0.05 }])] },
  storm_staff: { swing: [swings('twirl', 'Light, quick twirl', 0, ['swish', 0.3, 1.05]), swings('soft', 'Only soft air', 0, ['swish', 0.3, 0.95])],
    hit: [hits('crackle', 'Silver knock that crackles', 0.55, 0.4, ['nick', 0.5, 1, { fades: 0.05 }], ['plate', 0.35, 1.2], ['crackle', 0.16, 0.9, { fades: 0.14, below: 6000 }]), hits('chime', 'Plain silver knock', 0.55, 0.4, ['plate', 0.5, 1.2], ['nick', 0.35, 1, { fades: 0.05 }])] },
  cloud_staff: { swing: [{ id: 'less', name: 'As before, without metal', parts: mix({ ring: 0 }) }, swings('soft', 'Only soft air', 0, ['swish', 0.3, 1])],
    hit: [{ id: 'less', name: 'As before, without the clang', parts: mix({ ring: 0 }) }, hits('soft', 'Soft push of cloth and air', 0.8, 0.4, ['poof', 0.7, 0.95], ['cloth', 0.35, 0.9, { fades: 0.15 }])] },
  bloom_staff: { swing: [swings('petal', 'Petals and air', 0.2, ['swish', 0.24, 1.05]), swings('soft', 'Only soft air', 0, ['swish', 0.28, 0.95]), swings('wood', 'Light wood through leaves', 0, ['swish', 0.32, 0.9], ['leaf', 0.25, 1.1, { at: -0.06 }], ['creak', 0.08, 1.3, { at: -0.12, fades: 0.15 }])],
    hit: [hits('bud', 'A bud pops open', 0.25, 0.4, ['leaf', 0.7, 1], ['plop', 0.4, 1]), hits('branch', 'A leafy branch knocks', 0.5, 0.45, ['knock', 0.7, 0.9], ['leaf', 0.7, 0.9], ['rustle', 0.3, 1, { fades: 0.3 }]), hits('bloom', 'Only petals, the light does the rest', 0.12, 0.3, ['poof', 0.28, 0.9, { below: 2500 }], ['rustle', 0.14, 1.1, { fades: 0.25 }]), hits('tap', 'Soft wooden tap', 0.6, 0.5, ['knock', 0.45, 0.95])] },
  thorn_sword: { swing: [swings('light', 'Light wooden swish', 0, ['swish', 0.36, 1.05]), swings('switch', 'Thin like a twig', 0, ['swish', 0.36, 1.25, { at: -0.08 }])],
    hit: [hits('whack', 'Wood whacks and bites', 0.5, 0.5, ['knock', 0.8, 1], ['clack', 0.35, 1.05], ['slice', 0.2, 1.15], ['twig', 0.5, 1.15]), hits('thwack', 'Fuller wooden thwack', 0.4, 0.45, ['plank', 0.6, 1.2], ['knock', 0.6, 1.05])] },
  greatsword: { swing: [swings('heave', 'Heavy, with less wind', 0.45, ['swish', 0.3, 0.78, { at: -0.14 }]), swings('short', 'Short and late', 0, ['swish', 0.44, 0.8, { at: -0.13 }])],
    hit: [hits('timber', 'Heavy timber lands', 0.6, 0.45, ['plank', 1, 0.86], ['knock', 0.8, 0.75], ['clack', 0.4, 0.9], ['whump', 0.25, 1]), hits('split', 'Splits and cracks', 0.6, 0.45, ['clack', 0.8, 0.85], ['plank', 0.6, 1], ['slice', 0.35, 0.85])] },
  acorn_maul: { swing: [swings('mass', 'Slow mass, less air', 0.42, ['swish', 0.26, 0.74, { at: -0.16 }]), swings('short', 'Short and late', 0, ['swish', 0.42, 0.78, { at: -0.14 }])],
    hit: [hits('whump', 'Deep, with wood in it', 0.4, 0.6, ['whump', 0.9, 0.88], ['plank', 0.6, 0.85], ['rustle', 0.6, 0.95, { fades: 0.4, at: 0.02 }]), hits('bonk', 'Round wooden bonk', 0.5, 0.6, ['plank', 1, 0.8], ['whump', 0.5, 1])] },
  harvest_sickle: { swing: [swings('curve', 'Thin curved swish', 0, ['swish', 0.34, 1.2, { at: -0.09 }], ['blade', 0.08, 1.25, { at: -0.08, above: 3000 }]), swings('soft', 'Only soft air', 0, ['swish', 0.32, 1.05])],
    hit: [hits('reap', 'Reaps through leaves', 0.45, 0.4, ['slice', 0.6, 1.1, { below: 6500 }], ['rustle', 0.6, 1.1, { fades: 0.35 }], ['knock', 0.35, 1.1]), hits('snick', 'Snips, with a wooden knock', 0.5, 0.45, ['slice', 0.6, 1.25], ['clack', 0.5, 1.1])] },
  acorn_shield: { swing: [swings('shove', 'A short push of air', 0.2, ['swish', 0.26, 0.95, { at: -0.08 }]), swings('soft', 'Barely there', 0.35)],
    hit: [hits('shell', 'Hard shell knocks', 0.45, 0.4, ['clack', 0.55, 0.9, { below: 5000 }], ['plank', 0.65, 1.15], ['whump', 0.3, 1.15]), hits('bonk', 'Hollow wooden bonk', 0.4, 0.4, ['plank', 0.95, 1.1], ['whump', 0.3, 1.2])] },
  willow_bow: { swing: [swings('creak', 'Only cloth as it is drawn', 0, ['cloth', 0.12, 1, { at: -0.08 }]), swings('draw', 'Hardly heard', 0.3)],
    hit: [hits('thock', 'Arrow bites into it', 0.22, 0.4, ['knock', 0.4, 1.15], ['slice', 0.28, 1.25, { below: 7000 }]), hits('thud', 'Arrow thuds', 0.7, 0.45, ['knock', 0.6, 0.95], ['punch', 0.4, 1.2])] },
  emberwood_crossbow: { swing: [swings('hand', 'Only cloth and a hand on wood', 0, ['cloth', 0.12, 1.1, { at: -0.05 }]), swings('hush', 'Hardly heard', 0.3)],
    hit: [hits('thunk', 'A short bolt punches in', 0.25, 0.4, ['knock', 0.5, 1.2], ['nick', 0.4, 1.25, { fades: 0.05 }]), hits('thud', 'A dull bolt', 0.7, 0.45, ['punch', 0.45, 1.25], ['knock', 0.4, 1])] },
  emberwood_greatbow: { swing: [swings('creak', 'Only cloth as it is drawn', 0, ['cloth', 0.14, 0.88, { at: -0.08 }]), swings('draw', 'Hardly heard', 0.3)],
    hit: [hits('spear', 'A heavy arrow goes right through', 0.4, 0.5, ['knock', 0.6, 0.85], ['slice', 0.45, 0.95, { below: 7000 }]), hits('thud', 'A heavy thud', 0.8, 0.5, ['punch', 0.6, 0.95], ['knock', 0.6, 0.75])] },
  ramhorn_bow: { swing: [swings('creak', 'Only cloth as it is drawn', 0, ['cloth', 0.12, 0.95, { at: -0.08 }]), swings('draw', 'Hardly heard', 0.3)],
    hit: [hits('thock', 'Silver tip bites in', 0.25, 0.45, ['nick', 0.4, 1.1, { fades: 0.05 }], ['slice', 0.28, 1.2, { below: 8000 }]), hits('thud', 'Arrow thuds', 0.8, 0.45, ['knock', 0.6, 0.9], ['punch', 0.45, 1.1])] },
};
/** What the Silver Sword has besides its thump, for bosses and further enemies. */
const SILVER: readonly Take[] = [{ id: 'silver', name: 'Slice with a silver ring', of: [['slice', 1, 1], ['silver', 0.28, 1, { fades: 0.4 }]] }, { id: 'clean', name: 'Clean slice, no ring', of: [['slice', 1.1, 1.05], ['blade', 0.2, 1.1, { above: 1500 }]] }];
const ELEMENTS: readonly Take[] = [
  { id: 'short', name: 'Short burst', parts: parts => mix({}, { long: 0.5, bright: 1.2 })(parts).map(p => ({ ...p, loud: p.loud * 1.3 })) },
  { id: 'long', name: 'Soft and lingering', parts: parts => mix({}, { long: 1.6, bright: 0.8 })(parts).map(p => ({ ...p, loud: p.loud * 0.8 })) },
];
/** Of sounds made in code, by key. */
const one = (source: Strike, loud: number, rate: number, { at = 0, ...more }: NonNullable<Of[3]> = {}): Sounding => ({ layer: 'hit', source, at, loud, rate, ...more });
/** What each element does at the moment of the blow, and how much of its steady recording stays under that. */
const BITES: Readonly<Record<string, readonly [name: string, stays: number, ...Sounding[]]>> = {
  'lightning.again': ['One hard spark that buzzes out', 0.2, one('crackle', 0.7, 1.35, { fades: 0.08 }), one('nick', 0.25, 1.7, { fades: 0.05 }), one('buzz', 0.35, 1.7, { fades: 0.22, at: 0.03 })],
  fire: ['Catches fire', 0.7, one('flame', 0.6, 0.95, { fades: 0.5 }), one('whoof', 0.15, 1.2, { fades: 0.35 }), one('twig', 0.2, 1.5, { at: 0.14 })],
  lightning: ['A snap, then a short buzz', 0.35, one('snip', 0.5, 1.9, { fades: 0.06 }), one('crackle', 0.35, 1.8, { fades: 0.1, at: 0.01 }), one('buzz', 0.2, 2.2, { fades: 0.18, at: 0.05 })],
  frost: ['Ice cracks, dry', 0.06, one('crash', 0.4, 1.4, { fades: 0.12 }), one('clack', 0.25, 1.5, { fades: 0.06, at: 0.02 }), one('twig', 0.3, 1.7, { at: 0.05 })],
  wind: ['A softer gust', 0.5, one('gust', 0.55, 1.05, { fades: 0.6 }), one('leaf', 0.2, 1.3, { at: 0.08 })],
  shadow: ['A dark breath, drawn in', 0.6, one('pant', 0.45, 0.55, { fades: 0.4 }), one('whump', 0.35, 0.8, { fades: 0.2 })],
  radiance: ['A dry flash of heat', 0, one('whoof', 0.3, 1.6, { fades: 0.2 }), one('crackle', 0.12, 0.9, { fades: 0.1 }), one('poof', 0.4, 1.4)],
  life: ['Leaves rush together', 0.1, one('leaf', 0.6, 1.2), one('knock', 0.18, 1.9, { fades: 0.06, at: 0.05 }), one('rustle', 0.45, 1.25, { fades: 0.45, at: 0.05 }), one('leaf', 0.3, 0.9, { at: 0.12 })],
};
/** A steady recording that swells: how loud, how long, where it is loudest, how bright there and how high. */
const flow = (source: Texture, loud: number, long: number, peak: number, bright: number, rate = 1, at = 0): Sounding => ({ layer: 'element', source, at, loud, long, peak, bright, dull: bright / 5, rate });
const MADE: Readonly<Record<string, readonly Take[]>> = {
  // The bows: a string that is let go and falls back, the knock of the wood, and the arrow's own thin air.
  'bow.quick': [
    { id: 'pluck', name: 'The string lets go', made: ({ t, p, tone, hiss, play }) => { play([one('string', 1, 1.05), one('cloth', 0.2, 1.2)]); tone(t, 0.09, 330 * p, 150 * p, 0.5, 'triangle'); hiss(t + 0.01, 0.12, 3800 * p, 1300, 0.2, 0.02); } },
    { id: 'twang', name: 'Deeper, and it hums on', made: ({ t, p, tone, hiss, play }) => { play([one('string', 0.8, 0.9)]); tone(t, 0.24, 247 * p, 196 * p, 0.3, 'triangle'); hiss(t + 0.01, 0.12, 3200 * p, 1100, 0.18, 0.02); } },
  ],
  'bow.fan': [
    { id: 'pluck', name: 'One strong string, three arrows', made: ({ t, p, tone, hiss, play }) => { play([one('string', 1, 0.8), one('knock', 0.3, 0.9)]); tone(t, 0.2, 262 * p, 110 * p, 0.5, 'triangle'); [0, 0.02, 0.04].forEach(d => hiss(t + 0.01 + d, 0.15, 3800 * p, 1000, 0.2, 0.02)); } },
    { id: 'strum', name: 'Strummed', made: ({ t, p, hiss, play }) => { play([0, 0.028, 0.056].map((at, i) => one('string', 0.7, 0.85 + i * 0.13, { at }))); hiss(t + 0.02, 0.2, 3600 * p, 900, 0.26, 0.03); } },
  ],
  'bow.twin': [
    { id: 'pluck', name: 'Two strings, one after the other', made: ({ t, p, hiss, play }) => { play([one('string', 0.75, 1), one('string', 0.55, 1.18, { at: 0.03 })]); [0.01, 0.035].forEach(d => hiss(t + d, 0.12, 4000 * p, 1200, 0.18, 0.02)); } },
    { id: 'low', name: 'Both at once, deeper', made: ({ t, p, tone, hiss, play }) => { play([one('string', 0.95, 0.86)]); tone(t, 0.16, 262 * p, 140 * p, 0.4, 'triangle'); hiss(t + 0.01, 0.14, 3600 * p, 1000, 0.26, 0.02); } },
  ],
  'bow.ray': [
    { id: 'tick', name: 'As before, with a tick in place of the bells', made: ({ t, p, tone, hiss, play }) => { tone(t, 0.2, 150 * p, 32, 1.4); tone(t, 0.3, 230 * p, 66, 0.9, 'triangle'); hiss(t, 0.04, 6800, 2200, 1, 0.001); hiss(t, 0.36, 5200 * p, 600, 0.6, 0.004); play([one('string', 0.6, 0.8), one('nick', 0.35, 1.3, { fades: 0.08 })]); } },
    { id: 'loose', name: 'A strong string and a short silver tink', made: ({ t, p, tone, hiss, play }) => { play([one('string', 1.1, 0.8), one('whump', 0.35, 1.1, { fades: 0.2 }), one('silver', 0.1, 1.1, { fades: 0.07 })]); tone(t, 0.22, 240 * p, 90 * p, 0.6, 'triangle'); hiss(t, 0.3, 4600 * p, 700, 0.45, 0.012); } },
    { id: 'light', name: 'String and a breath of light', made: ({ t, p, hiss, play }) => { play([one('string', 1.05, 0.82), one('glimmer', 0.22, 0.95, { fades: 0.3 })]); hiss(t, 0.34, 4200 * p, 600, 0.42, 0.02); } },
  ],
  'bow.pierce': [
    { id: 'zip', name: 'A short zip through leaves', made: ({ play }) => play([one('slice', 0.35, 1.28, { fades: 0.09 }), one('leaf', 0.3, 1.2)]) },
    { id: 'tock', name: 'Dry tock', made: ({ play }) => play([one('knock', 0.5, 1.28, { fades: 0.12 })]) },
  ],
  'bow.stick': [
    { id: 'tock', name: 'It sticks in wood', made: ({ t, p, tone, play }) => { play([one('knock', 0.5, 1.15), one('clack', 0.15, 1.2)]); tone(t + 0.01, 0.12, 320 * p, 300 * p, 0.07, 'triangle'); } },
    { id: 'soft', name: 'Softer', made: ({ play }) => play([one('knock', 0.32, 1)]) },
  ],
  // The beam of the Wooden Staff: one warm breath for each pulse, a step higher each time, and no blow in it.
  ...Object.fromEntries([0, 1, 2].map(n => { const high = [1, 1.12, 1.26][n]!; return [`pulse.${n}`, [
    { id: 'breath', name: 'One warm breath that swells', made: ({ t, hum, play }) => { play([flow('radiance', 0.42, 1.15, 0.45, 4200, 0.85), flow('air', 0.16, 1.05, 0.45, 1300, 0.7), one('glimmer', 0.03, high * 0.6, { fades: 0.5, at: 0.06 })]); for (const [f, much] of [[196, 0.05], [197.1, 0.05], [294, 0.03], [392.8, 0.02], [588, 0.008]] as const) hum(t, 1.3, f, f, much, 0.5); } },
    { id: 'bloom', name: 'Leaves, light and a small bell', made: ({ play }) => play([flow('life', 0.42, 1, 0.4, 5000, 0.9), flow('air', 0.18, 0.9, 0.4, 1500, 0.8), one('rustle', 0.16, 1.2, { fades: 0.45 }), one('chime', 0.1, high, { fades: 0.45, at: 0.05 })]) },
  ] satisfies Take[]]; })),
  'wave.small': [
    { id: 'glass', name: 'Light like thin glass', made: ({ t, hiss, play }) => { hiss(t, 0.3, 2400, 1100, 0.14, 0.05); play([flow('radiance', 0.34, 0.45, 0.2, 9000, 1.1), one('glimmer', 0.11, 1.15, { fades: 0.2 })]); } },
    { id: 'air', name: 'Air with a little light', made: ({ t, hiss, play }) => { hiss(t, 0.34, 2200, 800, 0.26, 0.05); play([flow('radiance', 0.22, 0.4, 0.2, 8000, 1)]); } },
  ],
  'wave.large': [
    { id: 'glass', name: 'A wide wave of light', made: ({ t, tone, hiss, play }) => { hiss(t, 0.55, 2000, 450, 0.28, 0.06); tone(t, 0.3, 140, 55, 0.4); play([flow('radiance', 0.55, 0.85, 0.2, 9000, 0.9), one('glimmer', 0.17, 0.85, { fades: 0.35 }), one('glimmer', 0.09, 1.15, { at: 0.09, fades: 0.25 })]); } },
    { id: 'air', name: 'A gust with light in it', made: ({ t, tone, hiss, play }) => { hiss(t, 0.65, 1800, 350, 0.42, 0.06); tone(t, 0.32, 130, 50, 0.5); play([flow('radiance', 0.34, 0.8, 0.2, 7000, 0.85)]); } },
  ],
  dash: [
    { id: 'snap', name: 'Quick snap', made: ({ t, p, hiss }) => { hiss(t, 0.05, 2600 * p, 1200, 0.35, 0.003); hiss(t + 0.02, 0.16, 900 * p, 3000 * p, 0.45, 0.03); } },
    { id: 'gust', name: 'Soft gust', made: ({ t, p, hiss }) => { hiss(t, 0.38, 260 * p, 900 * p, 0.6, 0.12); hiss(t + 0.05, 0.3, 700 * p, 1700 * p, 0.16, 0.1); } },
  ],
  beaten: [
    { id: 'pop', name: 'Pop and one bell', made: ({ t, p, tone, hiss }) => { tone(t, 0.12, 420 * p, 120, 0.8); hiss(t, 0.08, 2600, 800, 0.4, 0.002); tone(t + 0.1, 0.5, 1047, 1045, 0.14, 'triangle'); } },
    { id: 'thud', name: 'Thud, no melody', made: ({ t, p, tone, hiss }) => { tone(t, 0.34, 140 * p, 36, 1.1); hiss(t, 0.14, 1100, 260, 0.5, 0.003); hiss(t + 0.12, 0.3, 2600, 700, 0.25, 0.04); } },
  ],
  'release.yellow': [
    { id: 'spark', name: 'Bright spark', made: ({ t, tone, hiss }) => { hiss(t, 0.06, 7000, 3000, 0.4, 0.002); [880, 1319, 1760].forEach((f, i) => tone(t + i * 0.035, 0.26, f, f, 0.12, 'triangle')); } },
    { id: 'surge', name: 'Deep rise', made: ({ t, tone, hiss }) => { tone(t, 0.3, 90, 260, 0.6, 'triangle'); hiss(t, 0.3, 300, 2600, 0.4, 0.24); tone(t + 0.26, 0.3, 660, 660, 0.14, 'triangle'); } },
  ],
  bit: [
    { id: 'dull', name: 'Dull and short', made: ({ t, p, tone, hiss }) => { tone(t, 0.16, 170 * p, 55, 1); hiss(t, 0.07, 900, 300, 0.6, 0.002); } },
    { id: 'sharp', name: 'Sharp sting', made: ({ t, p, tone, hiss }) => { hiss(t, 0.06, 4800, 1500, 0.8, 0.001); tone(t, 0.14, 620 * p, 190, 0.5, 'triangle'); tone(t, 0.2, 130, 48, 0.6); } },
  ],
};
/** What creatures say, from recordings. */
const SPOKEN: Readonly<Record<string, readonly Take[]>> = Object.fromEntries([...new Set([...Object.keys(WHOLE), ...Object.keys(DRY), ...Object.keys(VOICES)])].map(key => [key, [...(WHOLE[key] ? [WHOLE[key]] : []), ...(DRY[key] ? [DRY[key]] : []), ...(VOICES[key] ?? [])].map(([id, name, ...parts]) => ({ id, name, made: ({ play }: Tools) => play(parts.map(([source, loud, rate, fades, at = 0]) => one(source, loud, rate, { at, ...(fades && { fades }) }))) }))]));
/** Only at the blow, which is where an element's part begins at once. In the swing it stays as it is. */
function bitesOf(element: string): Take[] {
  const bite = BITES[element]; if (!bite) return [];
  const [name, stays, ...adds] = bite;
  const more = BITES[`${element}.again`] ? bitesOf(`${element}.again`) : [];
  return [{ id: element.endsWith('.again') ? 'spark' : 'bite', name, parts: parts => parts.some(p => p.layer === 'element' && p.at === 0) ? [...parts.map(p => ({ ...p, loud: p.loud * stays })), ...adds.map(p => ({ ...p, layer: 'element' as const }))] : [...parts] }, ...more];
}
/** All there are besides the usual one. Those from recordings come first. One key can have some of every kind. */
export const takesOf = (key: string): readonly Take[] => [...(Object.hasOwn(SPOKEN, key) ? SPOKEN[key]! : []), ...(Object.hasOwn(MADE, key) ? MADE[key]! : []), ...alikeOf(key)];
/** What a key gets because of its weapon or element. */
function alikeOf(key: string): readonly Take[] {
  const [what, weapon = '', move = ''] = key.split('.'), own = OWN[weapon as WeaponName], blows = weapon === 'moonsliver' ? SILVER : own?.hit;
  // A boss is big: the same blow with far more under it. And whoever else is hit only gets a little of it.
  if (what === 'thud' && blows) return blows.map(({ id, name, of = [] }) => ({ id, name, made: ({ t, p, tone, play }: Tools) => { const heavy = move === 'heavy'; tone(t, heavy ? 0.32 : 0.2, heavy ? 105 * p : 130 * p, 38, heavy ? 0.7 : 0.45); play([one('whump', heavy ? 0.8 : 0.45, heavy ? 0.82 : 1, { fades: heavy ? 0.4 : 0.25 }), one('deep', heavy ? 0.5 : 0.3, 0.9), ...of.map(([source, loud, rate, more]) => one(source, loud * (heavy ? 1 : 0.85), rate * (heavy ? 0.9 : 1.02), more))]); } }));
  if (what === 'body') { const yelp = YELPS[key as keyof typeof YELPS]; return yelp ? [{ id: 'own', name: 'With a small cry, now and then', parts: parts => [...parts, ...(Math.random() < yelp[2] ? [{ ...one(yelp[0], yelp[1], 1, { at: 0.02 }), foe: true as const }] : [])] }] : []; }
  if (key === 'hit.moonsliver.next') return [CUT, ...blows!.map(({ id, name, of = [] }): Take => ({ id, name, parts: parts => [...parts.map(p => ({ ...p, loud: p.loud * 0.7 })), ...of.slice(0, 2).map(([source, loud, rate, more]) => one(source, loud * 0.35, rate * 1.08, more))] }))];
  if (what === 'hit' && move === 'next' && blows) return blows.map(({ id, name, of = [] }) => ({ id, name, parts: parts => [...parts.map(p => ({ ...p, loud: p.loud * 0.7 })), ...of.slice(0, 2).map(([source, loud, rate, more]) => one(source, loud * 0.35, rate * 1.08, more))] }));
  if (/^(swing|hit)\.moonsliver\.\d+$/.test(key)) return key.startsWith('swing.') ? SILVER_SWINGS : SILVER_HITS;
  if (own && (what === 'swing' || (what === 'hit' && move !== 'next'))) return what === 'swing' ? own.swing : own.hit;
  return key.startsWith('swing.') ? SWINGS : /^hit\..+\.\d+$/.test(key) ? HITS : what === 'element' ? [...bitesOf(weapon), ...ELEMENTS] : [];
}
