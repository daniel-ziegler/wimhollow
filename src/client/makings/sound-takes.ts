// Other versions of single sounds, to choose from in the sound lab (?test=sound). The first is always the one that the game has.
import { isFlowing, type Sounding, type Source } from './sounds';

export interface Tools {
  /** When it begins, and a little chance for the pitch. */
  t: number; p: number;
  tone(when: number, length: number, from: number, to: number, volume: number, type?: OscillatorType): void;
  hiss(when: number, length: number, from: number, to: number, volume: number, attack?: number): void;
}
export interface Take { id: string; name: string; /** For a sound from parts. */ parts?: (parts: readonly Sounding[]) => Sounding[]; /** For one made in code, in place of it. */ made?: (tools: Tools) => void }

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
const SILVER_HITS: readonly Take[] = ([
  ['silver', 'Slice with a silver ring', 0.22, 0.4, [['slice', 1, 1], ['blade', 0.22, 1.15, 2500], ['silver', 0.32, 1]]],
  ['clean', 'Clean slice, no ring', 0.2, 0.45, [['slice', 1.1, 1.06], ['blade', 0.25, 1.1, 1500]]],
  ['deep', 'Deep slice with weight', 0.95, 0.4, [['slice', 1, 0.86], ['silver', 0.14, 0.85]]],
] as const).map(([id, name, thump, theirs, of]) => ({ id, name, parts: parts => {
  const strong = Math.max(0, Math.min(1, (1.14 - (parts.find(p => p.source === 'thump')?.rate ?? 1)) / 0.3));
  return [...parts.filter(p => p.foe || p.layer === 'element' || p.source === 'thump' || p.source === 'deep').map(p => p.layer === 'element' ? p : { ...p, loud: p.loud * (p.foe ? theirs : thump) }),
    ...of.map(([source, loud, rate, above]): Sounding => ({ layer: source === 'silver' ? 'tail' : 'hit', source, at: source === 'blade' ? 0.01 : 0, loud: loud * (0.85 + 0.35 * strong), rate: rate * (1.06 - 0.2 * strong), ...(source === 'silver' && { fades: 0.35 + 0.5 * strong }), ...(above && { above }) }))];
} }));
const ELEMENTS: readonly Take[] = [
  { id: 'short', name: 'Short burst', parts: parts => mix({}, { long: 0.5, bright: 1.2 })(parts).map(p => ({ ...p, loud: p.loud * 1.3 })) },
  { id: 'long', name: 'Soft and lingering', parts: parts => mix({}, { long: 1.6, bright: 0.8 })(parts).map(p => ({ ...p, loud: p.loud * 0.8 })) },
];
/** Of sounds made in code, by key. */
const MADE: Readonly<Record<string, readonly Take[]>> = {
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
/** All there are besides the usual one. */
export function takesOf(key: string): readonly Take[] {
  if (Object.hasOwn(MADE, key)) return MADE[key]!;
  if (/^(swing|hit)\.moonsliver\.\d+$/.test(key)) return key.startsWith('swing.') ? SILVER_SWINGS : SILVER_HITS;
  return key.startsWith('swing.') ? SWINGS : /^hit\..+\.\d+$/.test(key) ? HITS : key.startsWith('element.') ? ELEMENTS : [];
}
