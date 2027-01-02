// Seeing one attack at a time, only for trying things alone (?test=feel): the enemy does that one again and again, as in the game, and leaves its others out.
import type { Adventure } from '../adventure';
import type { BossKind } from './bosses';
import type { Imp } from './imps';
import type { ImpKind } from './kinds';
import { REMADE } from './kinds/remade';
import type { ToadAct } from './toad';

export type GiantId = 'wartlock' | BossKind;
export const GIANT_IDS: readonly GiantId[] = ['wartlock', 'seamantis', 'bellwether', 'knightshift', 'snufferer'];
export const GIANT_NAMES: Readonly<Record<GiantId, string>> = { wartlock: 'The Wartlock', seamantis: 'The Seamantis', get bellwether() { return REMADE.on ? 'The Tollstorm' : 'The Bellwether'; }, knightshift: 'Brightbeard', snufferer: 'The Pandragon' };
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
  wartlock: { dizzy: { name: 'Is stunned, no attack', tip: 'It gets up after a few seconds, and is stunned again soon.' }, smash: { name: 'Claw smash' }, slash: { name: 'Sweep' }, double: { name: 'Two sweeps' }, dash: { name: 'Rush' }, fire: { name: 'Fireball' }, rain: { name: 'Rain of fire' }, lob: { name: 'Fire for everyone' }, great: { name: 'Great fire', tip: 'Hit it until the fire goes out, or run out of the circle.' }, hunt: { name: 'Rush at whoever heals', tip: 'Stand a few steps away from it.' }, chase: { name: 'Runs after you and swings', tip: 'Dash just before it hits, or hold up a shield.' } } satisfies Partial<Record<ToadAct, Attack>>,
  seamantis: {
    stunned: { name: 'Is stunned, no attack', tip: 'It gets up after a few seconds, and is stunned again soon.' }, swat: { name: 'Quick sweep' }, slash: { name: 'Three sweeps' }, pounce: { name: 'Jumps on you' }, snip: { name: 'Two cuts' }, sew: { name: 'Seams in the ground' }, tie: { name: 'Ties you to a button' }, shade: { name: 'Cuts your shadow loose' }, burst: { name: 'Needles in all directions' }, hem: { name: 'Big circle around her' }, weave: { name: 'Bands woven over the ground' }, chase: { name: 'Runs after you and swings', tip: 'Dash just before it hits, or hold up a shield.' },
  },
  bellwether: {
    stunned: { name: 'Is stunned, no attack', tip: 'It gets up after a few seconds, and is stunned again soon.' }, butt: { name: 'Horns' }, charge: { name: 'Charge' }, toll: { name: 'Rings of the bell' }, fork: { name: 'Lightning in lanes' }, leap: { name: 'Jump with lightning' }, burst: { name: 'Lightning on spots' }, shed: { name: 'Shakes out lambs' }, wheel: { name: 'Wheel of lightning' }, squall: { name: 'Storm, then thunder', tip: 'Keep moving. When the large circle comes, stand behind a boulder or run out of it.' }, gather: { name: 'Empty after its storm', tip: 'Every blow does more now.' }, chase: { name: 'Runs after you and swings', tip: 'Dash just before it hits, or hold up a shield.' },
  },
  knightshift: { stunned: { name: 'Is stunned, no attack', tip: 'It gets up after a few seconds, and is stunned again soon.' }, slices: { name: 'Sword: three cuts and once around', tip: 'Everybody else steps back before he spins.' }, dashes: { name: 'Sword: dashes through somebody', tip: 'Step out of the lane.' }, clock: { name: 'Sword: the hand of a clock', tip: 'Go where it has just been. Later it turns back.' },
    thrusts: { name: 'Spear: three stabs and a wide sweep', tip: 'Stand beside him and not behind whoever he is after.' }, leaps: { name: 'Spear: jumps on whoever is furthest away', tip: 'Run out of the circle, then stand between the lines.' }, rows: { name: 'Spear: rows of spears', tip: 'Step to where the last ones flew.' },
    bashes: { name: 'Shield: two blows, then its edge', tip: 'Have room behind you, because it pushes you away.' }, charges: { name: 'Shield: charges', tip: 'Step to the side.' }, closes: { name: 'Shield: light over everything', tip: 'Shield up: run to him. Shield down: get away from him.' },
    pounds: { name: 'Hammer: left, right, and down', tip: 'It is for whoever he is after. Nobody else stands in front of him.' }, bounds: { name: 'Hammer: jumps on you', tip: 'Run out of the circle.' }, quakes: { name: 'Hammer: the ground breaks', tip: 'Run as far as you can, then step from one side to the other.' },
    shots: { name: 'Bow: arrows through everybody', tip: 'Nobody stands behind whoever he is after.' }, vaults: { name: 'Bow: jumps back and shoots a fan', tip: 'Stand between two lines.' }, rains: { name: 'Bow: it rains arrows', tip: 'Keep moving, always the same way.' } },
  // The Pandragon, see bosses/pandragon.ts.
  snufferer: { stunned: { name: 'Is stunned, no attack', tip: 'It gets up after a few seconds, and is stunned again soon.' }, bats: { name: 'Two paws, then its tail behind it', tip: 'Stand at its side.' }, wiggles: { name: 'Wiggles, and pounces on somebody', tip: 'Jump aside when it stops wiggling.' }, swipes: { name: 'Stage 2: claps, bumps with its belly, slams', tip: 'Stand at its side, and not close for the belly.' }, lunges: { name: 'Stage 3: three puffs of wind, then its tail', tip: 'Nobody stands behind whoever it is after, or behind its back.' }, slaps: { name: 'Slaps its tail down behind it', tip: 'Its tail goes straight up first. Stand at its side, because the air it blasts out goes far.' },
    rolls: { name: 'Rolls over somebody', tip: 'Step to the side.' }, flops: { name: 'Stage 2: belly flop', tip: 'Run out, then go in to where it landed.' }, dives: { name: 'Stage 3: dives at one after another', tip: 'Step to the side, and stay away from where it lands.' },
    blows: { name: 'Blows wind and leaves in all directions', tip: 'The grass leans to its mouth where it blows next. Go to where it has just blown.' }, sprouts: { name: 'Drums until stars of wind fall on everybody', tip: 'Keep walking, out of the whirls and away from each other.' }, stomps: { name: 'Stage 2: the ground leaps in rings', tip: 'The turf trembles where it leaps next. The rings always come in the same order.' }, blooms: { name: 'Stage 3: a storm of leaves', tip: 'Stand where it stays calm and sunny.' },
    hungry: { name: 'Stage 2: small red pandas bring it snacks', tip: 'Beat them all before they get there.' } },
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
