// Seeing one attack at a time, only for trying things alone (?test=feel): the enemy does that one again and again, as in the game, and leaves its others out.
import type { Adventure } from '../adventure';
import type { BossKind } from './bosses';
import type { Imp } from './imps';
import type { ImpKind } from './kinds';
import { REMADE } from './kinds/remade';
import type { ToadAct } from './toad';

export type GiantId = 'wartlock' | BossKind;
export const GIANT_IDS: readonly GiantId[] = ['wartlock', 'seamantis', 'bellwether', 'knightshift', 'snufferer'];
export const GIANT_NAMES: Readonly<Record<GiantId, string>> = { wartlock: 'The Wartlock', seamantis: 'The Seamantis', get bellwether() { return REMADE.on ? 'The Tollstorm' : 'The Bellwether'; }, knightshift: 'The Knightshift', snufferer: 'The Snufferer' };
export const isGiant = (id: string): id is GiantId => (GIANT_IDS as readonly string[]).includes(id);
export type FoeId = ImpKind | GiantId;

interface Attack { readonly name: string; /** What to do to see it, if standing there isn't enough. */ readonly tip?: string; /** Holds back the others of a small enemy, by the notes it keeps for itself. */ readonly holds?: (imp: Imp, now: number, full: number) => void }
/** Later than any fight goes on. */
const NEVER = 9e15;
/** Not before `more` from now. */
const soon = (imp: Imp, key: string, at: number) => { imp.memory[key] = Math.min(imp.memory[key] ?? at, at); };

/** Every attack there is. The ids of the giants' attacks are the names of what they do in their own files. */
export const ATTACKS = {
  imp: { pounce: { get name() { return REMADE.on ? 'Slashes' : 'Pounce'; } } },
  netter: {
    net: { name: 'Throws a net', tip: 'Stand still for it, then swing: every hit frees you sooner.', holds: imp => { imp.memory.rock = NEVER; } },
    rock: { name: 'Throws rocks', holds: imp => { imp.memory.ready = NEVER; } },
  },
  mender: { heal: { name: 'Mends its friends', tip: 'It needs a hurt friend beside it. Two hurt ones for its large heal. Any hit stops it, until the staff is down.' } },
  huffball: {
    sting: { name: 'Stings', holds: imp => { imp.memory.reaches = imp.memory.leaps = NEVER; } },
    hold: { name: 'Holds you with tentacles and drinks', tip: 'Dash just before they reach you, or swing three times to cut one.', holds: (imp, now) => { imp.memory.leaps = NEVER; soon(imp, 'reaches', now + 900); } },
    leap: { name: 'Leaps at you', tip: 'Stay a few steps away.', holds: (imp, now) => { imp.memory.reaches = NEVER; soon(imp, 'leaps', now + 900); } },
  },
  prismhorn: {
    charge: { name: 'Charges', holds: imp => { imp.memory.splits = NEVER; } },
    shells: { name: 'Breaks up into several', tip: 'Watch the one that shines warm, and hit that one.', holds: (imp, now) => { if (!imp.memory.many) soon(imp, 'splits', now + 900); } },
  },
  barkguard: {
    slam: { name: 'Slams its shield down', holds: imp => { imp.memory.rushes = NEVER; } },
    rush: { name: 'Runs you over', tip: 'Stay a few steps away.', holds: (imp, now) => { soon(imp, 'rushes', now + 900); } },
  },
  drizzlepot: { pool: { name: 'Pours a pool', tip: 'Hit it while it tips over or pours.' } },
  cub: { rush: { name: 'Runs after you and slashes' } },
  thistlurk: { whirl: { name: 'Whirls along a line, twice if it misses' } },
  hive: {
    fling: { name: 'Flings honey', holds: imp => { imp.memory.borne = 0; } },
    swell: { name: 'Swells and scoots off', tip: 'Stay close to it.', holds: (imp, now) => { imp.memory.ready = NEVER; soon(imp, 'calm', now + 1500); } },
  },
  totter: { slam: { name: 'Slams down twice' } },
  whirl: { spin: { name: 'Spins after you' } },
  bellstilt: {
    petals: { name: 'Poison petals', holds: imp => { imp.memory.next = NEVER; } },
    cloud: { name: 'Poison cloud', holds: (imp, now) => { imp.memory.shot = NEVER; imp.memory.aims = 0; soon(imp, 'next', now + 3500); } },
  },
  fleecer: {
    leaps: { name: 'Leaps', holds: imp => { imp.memory.bite = NEVER; } },
    bites: { name: 'Three bites', tip: 'Stay close to it.', holds: (imp, now) => { imp.memory.ready = NEVER; soon(imp, 'bite', now + 1500); } },
  },
  oompaw: {
    blast: { name: 'Lightning blast', holds: imp => { imp.memory.toot = NEVER; } },
    air: {
      name: 'Gust that pushes you away', tip: 'Go close to it.',
      // The blast follows right after the gust, so it is called off.
      holds: (imp, now) => { imp.memory.ready = imp.memory.slide = NEVER; soon(imp, 'toot', now + 1500); if (imp.state === 'wind') { imp.state = 'chase'; imp.since = now; } },
    },
  },
  moletain: {
    row: { name: 'Slap and a row of stones', holds: imp => { imp.memory.fence = NEVER; } },
    fence: { name: 'Fence of stones around you', holds: (imp, now, full) => { imp.hp = Math.min(imp.hp, full * 0.6); soon(imp, 'fence', now); } },
  },
  wartlock: { smash: { name: 'Claw smash' }, slash: { name: 'Sweep' }, double: { name: 'Two sweeps' }, dash: { name: 'Rush' }, fire: { name: 'Fireball' }, rain: { name: 'Rain of fire' }, lob: { name: 'Fire for everyone' }, great: { name: 'Great fire', tip: 'Hit it until the fire goes out, or run out of the circle.' }, hunt: { name: 'Rush at whoever heals', tip: 'Stand a few steps away from it.' }, chase: { name: 'Runs after you and swings', tip: 'Dash just before it hits, or hold up a shield.' } } satisfies Partial<Record<ToadAct, Attack>>,
  seamantis: {
    swat: { name: 'Quick sweep' }, slash: { name: 'Three sweeps' }, pounce: { name: 'Jumps on you' }, snip: { name: 'Two cuts' }, sew: { name: 'Seams in the ground' }, tie: { name: 'Ties you to a button' }, shade: { name: 'Cuts your shadow loose' }, burst: { name: 'Needles in all directions' }, hem: { name: 'Big circle around her' }, weave: { name: 'Bands woven over the ground' }, chase: { name: 'Runs after you and swings', tip: 'Dash just before it hits, or hold up a shield.' },
  },
  bellwether: {
    butt: { name: 'Horns' }, charge: { name: 'Charge' }, toll: { name: 'Rings of the bell' }, fork: { name: 'Lightning in lanes' }, leap: { name: 'Jump with lightning' }, burst: { name: 'Lightning on spots' }, shed: { name: 'Shakes out lambs' }, wheel: { name: 'Wheel of lightning' }, squall: { name: 'Storm, then thunder', tip: 'Keep moving. When the large circle comes, stand behind a boulder or run out of it.' }, gather: { name: 'Empty after its storm', tip: 'Every blow does more now.' }, chase: { name: 'Runs after you and swings', tip: 'Dash just before it hits, or hold up a shield.' },
  },
  knightshift: { slices: { name: 'Sword: three cuts and once around', tip: 'Everybody else steps back before he spins.' }, dashes: { name: 'Sword: dashes through somebody', tip: 'Step out of the lane.' }, clock: { name: 'Sword: the hand of a clock', tip: 'Go where it has just been. Later it turns back.' },
    thrusts: { name: 'Spear: three stabs and a wide sweep', tip: 'Stand beside him and not behind whoever he is after.' }, leaps: { name: 'Spear: jumps on whoever is furthest away', tip: 'Run out of the circle, then stand between the lines.' }, rows: { name: 'Spear: rows of spears', tip: 'Step to where the last ones flew.' },
    bashes: { name: 'Shield: two blows, then its edge', tip: 'Have room behind you, because it pushes you away.' }, charges: { name: 'Shield: charges', tip: 'Step to the side.' }, closes: { name: 'Shield: light over everything', tip: 'Shield up: run to him. Shield down: get away from him.' },
    pounds: { name: 'Hammer: left, right, and down', tip: 'It is for whoever he is after. Nobody else stands in front of him.' }, bounds: { name: 'Hammer: jumps on you', tip: 'Run out of the circle.' }, quakes: { name: 'Hammer: the ground breaks', tip: 'Run as far as you can, then step from one side to the other.' },
    shots: { name: 'Bow: arrows through everybody', tip: 'Nobody stands behind whoever he is after.' }, vaults: { name: 'Bow: jumps back and shoots a fan', tip: 'Stand between two lines.' }, rains: { name: 'Bow: it rains arrows', tip: 'Keep moving, always the same way.' } },
  snufferer: { claws: { name: 'Two claws, then both at once', tip: 'The last one comes late.' }, scales: { name: 'Heavy dust falls on you', tip: 'Keep moving.' }, plunges: { name: 'Flies up and comes down on you', tip: 'Watch its shadow, and run out of it.' }, gapes: { name: 'Breathes in, and shuts on whoever is near', tip: 'Run away from it all the time, and dash at the end.' }, quakes: { name: 'The ground bursts, further out each time', tip: 'Step in behind the first ring.' }, calls: { name: 'Calls small moths with lamps', tip: 'Beat them, and they leave their lamps.' }, snuff: { name: 'Puts out the light', tip: 'Stand at a lamp on the ground before it is dark.' }, chase: { name: 'Goes after you and swings', tip: 'Dash just before it hits, or hold up a shield.' },
    beats: { name: 'Stage 2: gusts from its wings', tip: 'Step aside.' }, swoops: { name: 'Stage 2: flies across the clearing', tip: 'Step aside, not back.' }, eyes: { name: 'Stage 2: light from the eyes on its wings', tip: 'Move around it, the way that the light turns.' },
    sweeps: { name: 'Stage 3: a burning wing over one half, then the other', tip: 'Change sides each time.' }, embers: { name: 'Stage 3: fire out of its five lanterns', tip: 'Go between the circles.' } },
} as const satisfies Record<FoeId, Record<string, Attack>>;
/** One attack of one enemy, such as "fleecer.bites". */
export interface OneAttack { readonly of: FoeId; readonly attack: string }
export const attacksOf = (of: FoeId): [string, Attack][] => Object.entries(ATTACKS[of] as Record<string, Attack>);
export function attackOf(text: string): OneAttack | null {
  const [of = '', attack = ''] = text.split('.');
  return Object.hasOwn(ATTACKS, of) && Object.hasOwn(ATTACKS[of as FoeId], attack) ? { of: of as FoeId, attack } : null;
}

const only = new WeakMap<Adventure, OneAttack>();
export const showOnly = (adventure: Adventure, one: OneAttack | null) => { if (one) only.set(adventure, one); else only.delete(adventure); };
/** Call it before each step, for each small enemy. */
export function holdBack(adventure: Adventure, imp: Imp, full: number) {
  const one = only.get(adventure);
  if (one?.of === imp.kind) (ATTACKS[one.of] as Record<string, Attack>)[one.attack]!.holds?.(imp, adventure.now, full);
}
/** The attack that a giant does now, whatever it would pick. */
export const onlyOf = (adventure: Adventure, of: GiantId): string | null => { const one = only.get(adventure); return one?.of === of ? one.attack : null; };
/** It walks this close first. */
export const ONLY_NEAR = 4.2;
