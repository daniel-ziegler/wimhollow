// What a blow sounds like, put together by the same rules as what it looks like (mix.ts). No pair of weapon and element is designed by hand, and nothing here plays anything.
// A sound is made of parts from four layers: the swing, the hit, the element and the tail. client/ui/features/woven.ts plays them, from any set of recordings.
import { clamp } from '../../rules/numbers';
import type { WeaponName } from '../../rules/features/combat';
import type { Element } from '../pack/look';
import { mixOf } from './mix';
import { BODIES, MATERIALS, type Foe, type PieceSort, type Way } from './matter';

/** Short sounds, which are only ever played as they are: a stretched blow turns to mush. */
export const STRIKES = ['thump', 'deep', 'chop', 'punch', 'poof', 'tick', 'leaf', 'cloth', 'drop', 'ring', 'slice', 'blade', 'swish', 'silver', 'plate', 'chink', 'nick', 'clang', 'plank', 'knock', 'clack', 'whump', 'rustle', 'crash', 'crackle', 'rumble', 'string', 'glimmer', 'taut', 'warmth',
  // Creatures, and what they do.
  'growl', 'croak', 'burble', 'snuffle', 'yap', 'chatter', 'bleat', 'squish', 'clatter', 'boing', 'twang', 'buzz', 'gust', 'twig', 'scrape', 'glug', 'toot', 'snarl', 'moan', 'tweet', 'fizz', 'plop', 'pound', 'chime', 'gasp', 'flame', 'whoof', 'roar', 'pant', 'flap', 'creak', 'snip',
  // Whole sounds for one thing only, see own-sounds.ts: a sword's blow and its heavy one, being hurt, an imp, and how each enemy falls.
  'sever', 'hew', 'ouch', 'impwarn', 'impbite', 'imppeek', 'impyelp', 'fallimp', 'fallcub', 'fallnetter', 'fallmender', 'falldrizzlepot', 'fallthistlurk', 'fallhuffball', 'fallbarkguard', 'fallprismhorn', 'fallhive', 'falltotter', 'fallwhirl', 'fallbellstilt', 'fallfleecer', 'falloompaw', 'fallmoletain'] as const;
export type Strike = (typeof STRIKES)[number];
/** Steady recordings, of which a part is cut out that is as long as it has to be. */
export type Texture = 'air' | Element;
export type Source = Strike | Texture;
export const TEXTURES: readonly Texture[] = ['air', 'fire', 'lightning', 'frost', 'wind', 'shadow', 'radiance', 'life'];

export const LAYERS = { swing: 'Swing', hit: 'Hit', element: 'Element', tail: 'Ring and pieces' } as const;
export type Layer = keyof typeof LAYERS;
/** at: in seconds, from when the blow lands. loud: 1 is the usual loudness of its kind. */
interface Part { layer: Layer; at: number; loud: number; /** How much faster it plays, and so how much higher it is. */ rate: number; /** It comes from whoever is hit, and not from the weapon. */ foe?: true }
/** fades: how long until it is gone, if that is shorter than the recording. below, above: what is let through, in hertz. */
export interface Struck extends Part { source: Strike; fades?: number; below?: number; above?: number }
/** long: in seconds. peak: how far into it it is loudest, from 0 to 1. bright: how far its tone opens there, in hertz. dull: where that begins and ends. */
export interface Flowing extends Part { source: Texture; long: number; peak: number; bright: number; dull: number }
export type Sounding = Struck | Flowing;
export const isFlowing = (part: Sounding): part is Flowing => 'long' in part;

export interface Asked {
  weapon: WeaponName; element: Element | null; /** null: only the air. */ foe: Foe | null;
  /** How long the whole attack takes, in milliseconds. */ long: number;
  /** From 0 for a light tap to 1 for the hardest slam. */ strong: number;
  /** How long the element goes on, next to what the rules say. */ lasts?: number;
}

/** How each way of striking meets something. */
const WAYS: Readonly<Record<Way, readonly (readonly [Strike, loud: number, rate: number])[]>> = {
  cut: [['chop', 0.6, 1.05], ['punch', 0.4, 1.12]], stab: [['chop', 0.65, 1.16], ['punch', 0.3, 1.18]], blunt: [['punch', 0.8, 0.95]], arrow: [['tick', 0.45, 0.95], ['punch', 0.5, 1.16]], magic: [['poof', 0.6, 1.08]],
};
/** How the pieces of an enemy sound as they come off. */
const PIECE_SOUNDS: Readonly<Record<PieceSort, Strike>> = { petal: 'leaf', leaf: 'leaf', dust: 'poof', chip: 'tick', drop: 'drop', wool: 'cloth', spore: 'poof' };
/** What is an element's own: how long it goes on after a usual blow, in seconds, how soon it is loudest, and its tone. */
const VOICES: Readonly<Record<Element, { lasts: number; peak: number; bright: number; dull: number; loud: number }>> = {
  fire: { lasts: 0.6, peak: 0.12, bright: 9000, dull: 1400, loud: 1 }, lightning: { lasts: 0.36, peak: 0.02, bright: 16000, dull: 5000, loud: 0.9 }, frost: { lasts: 0.62, peak: 0.04, bright: 16000, dull: 6000, loud: 0.85 },
  wind: { lasts: 0.75, peak: 0.35, bright: 7000, dull: 900, loud: 1 }, shadow: { lasts: 0.85, peak: 0.3, bright: 2600, dull: 500, loud: 1.1 }, radiance: { lasts: 0.8, peak: 0.08, bright: 14000, dull: 5000, loud: 0.8 }, life: { lasts: 0.7, peak: 0.16, bright: 11000, dull: 2500, loud: 0.9 },
};
/** Measured on 28 December 2026: in a shorter one, the hit covers most elements so that they sound alike. */
const SHORTEST = 0.35;
/** An attack of this length changes nothing about how long the parts are. */
const USUAL = 500;
/** So far a short sound may be played faster or slower before it stops sounding like itself. */
export const RATES = [0.78, 1.28] as const;
const within = (v: number, least: number, most: number) => Math.max(least, Math.min(most, v)), rated = (rate: number) => within(rate, RATES[0], RATES[1]);
/** How hard a move strikes, from how much it staggers. The slam of the Silver Hammer is 1. */
export const strengthOf = (stagger: number) => clamp(Math.max(0, stagger) / 40) ** 0.7;

/** Everything that is heard before a blow lands, and as the weapon swings on. */
export function swingOf({ weapon, element, long, strong }: Asked): Sounding[] {
  const { making, item } = mixOf(weapon, element, null), { shines, hard } = MATERIALS[making.material], much = making.way === 'magic' ? 0.55 : making.way === 'arrow' ? 0.5 : 1;
  // Air is heard for about half of an attack. It is loudest just before the blow, however long that is.
  const goes = Math.max(0.09, long / 1000 * 0.52), peak = 0.62, at = -goes * peak - 0.02, quick = within(USUAL / long, 0.35, 1.8);
  const parts: Sounding[] = [{ layer: 'swing', source: 'air', at, long: goes, peak, loud: (0.5 + 0.4 * strong) * much, rate: rated(1.2 - 0.4 * strong), bright: (2600 + 1500 * shines) * quick ** 0.6 * (1.15 - 0.4 * strong) + 900, dull: 420 }];
  if (element) { const v = VOICES[element]; parts.push({ layer: 'element', source: element, at: at + goes * 0.12, long: goes * 1.1, peak: 0.6, loud: 0.34 * v.loud * (0.6 + 0.4 * item.tint), rate: rated(1.1 - 0.2 * strong), bright: v.bright, dull: v.dull }); }
  // Polished metal whispers as it is swung.
  if (shines * hard > 0.5) parts.push({ layer: 'tail', source: 'ring', at: -0.06, loud: 0.07 * shines, rate: 1.25, fades: Math.min(0.5, goes), above: 2200 });
  return parts;
}

/** Everything that is heard from the moment it lands. again: one more enemy of the same swing, which only thumps. */
export function hitOf({ weapon, element, foe, long, strong, lasts = 1 }: Asked, again = false): Sounding[] {
  if (!foe) return [];
  const { making, body, stays } = mixOf(weapon, element, foe), stuff = MATERIALS[making.material], like = BODIES[foe], soft = again ? 0.45 : 1, low = 1.14 - 0.3 * strong, parts: Sounding[] = [];
  const add = (part: Sounding) => { if (part.loud > 0.02) parts.push({ ...part, rate: rated(part.rate) }); };
  // The body of the blow: a light thump gives way to a deep one as it gets harder.
  add({ layer: 'hit', source: 'thump', at: 0, loud: (0.75 - 0.3 * strong) * soft, rate: low }); add({ layer: 'hit', source: 'deep', at: 0, loud: Math.max(0, strong - 0.25) * 1.25 * soft, rate: low });
  if (!again) for (const [source, loud, rate] of WAYS[making.way]) add({ layer: 'hit', source, at: 0, loud: loud * (0.75 + 0.35 * strong) * (source === 'chop' ? 0.6 + 0.5 * stuff.hard : 1), rate: rate * (1.08 - 0.2 * strong), ...(source === 'chop' && { below: 3500 + 6000 * stuff.shines }) });
  // What comes off the enemy: more of it, and for longer, after a hard blow.
  const all = like.gives.reduce((sum, [, many]) => sum + many, 0), bits = again ? 1 : 1 + Math.round(3 * strong);
  for (const [sort, many] of like.gives) for (let i = 0; i < bits; i++) add({ layer: i ? 'tail' : 'hit', source: PIECE_SOUNDS[sort], foe: true, at: 0.006 + i * (0.05 + 0.03 * strong), loud: 0.62 * (many / all) ** 0.6 * soft * 0.72 ** i, rate: (1.12 - 0.16 * strong) * (1 + i * 0.05) });
  if (again) return parts;
  // Metal rings on, and longer in something hard. A slow blow lets it ring out.
  const rings = stuff.hard * stuff.shines; if (rings > 0.3) add({ layer: 'tail', source: 'ring', at: 0.004, loud: rings * (0.2 + 0.1 * strong + 0.2 * like.hard), rate: 1.12 - 0.28 * strong, fades: (0.22 + 0.5 * strong) * (0.7 + like.hard) * within(long / USUAL, 0.6, 2) ** 0.5 });
  if (element) {
    const v = VOICES[element], goes = Math.max(SHORTEST, v.lasts * stays * (0.8 + 0.5 * strong) * (Math.max(0, long) / USUAL) ** 0.6 * lasts);
    add({ layer: 'element', source: element, at: 0, long: goes, peak: v.peak * Math.min(1, 0.6 / goes), loud: v.loud * (0.55 + 0.3 * strong) * (0.55 + 0.45 * body.tint), rate: 1.08 - 0.18 * strong, bright: v.bright, dull: v.dull });
  }
  return parts;
}
/** A whole blow. */
export const soundOf = (asked: Asked): Sounding[] => [...swingOf(asked), ...hitOf(asked)];
/** How long a list of parts goes on, without what a short sound has after its end. */
export const spanOf = (parts: readonly Sounding[]) => { const flows = parts.filter(isFlowing); return flows.length ? [Math.min(...flows.map(p => p.at)), Math.max(...flows.map(p => p.at + p.long))] as const : [0, 0] as const; };
