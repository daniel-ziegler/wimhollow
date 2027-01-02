// Every sound that the sound lab goes through (?test=sound), and how to hear each in a real fight. A new sound of a fight gets a line here.
import { signOf, SOUND_KEYS } from '../../keys';
import { ELEMENT_IDS } from '../../../rules/patchwork';
import { HEARD, type Heard } from './heard';
import { DRY } from '../../makings/dry-sounds';
import { OWN } from '../../makings/own-sounds';
import type { Game } from '../../game';
import type { Happening } from '../../fight';
import type { Element } from '../../pack/look';
import { WEAPONS, type Weapon, type WeaponName } from '../../../rules/features/combat';
import { IMP_KIND_IDS, plainOf, type ImpKind } from '../../../rules/features/kinds';
import type { Feel } from '../../../rules/features/feel-try';
import { ITEMS, type ItemId } from '../../../rules/items';
import { attacksOf, GIANT_NAMES, isGiant, type FoeId } from '../../../rules/features/one-attack';
import { CHOICES } from '../../../rules/features/offhands-try';
import type { Alone } from '../features/combat-sounds';
import { POWERS } from '../../makings/matter';
import { NEW } from '../../makings/tunes';
import type { SceneSound } from '../../makings/scene-sounds';

/** How to bring it about: hold the left click until this hit of the combo, or press something once. wait: only stand there. */
export interface Scene { does: 'combo' | 'right' | 'shift' | 'dash' | 'wait'; move?: number; /** Whom you meet, as in the feel lab (crowdOf). */ meet: string; feel: Feel; /** Walk up to it first, for so many milliseconds. */ walks?: number; /** With the attacks that only scary Elites have (kinds/dread.ts). */ dread?: boolean; /** A boss, who takes a while. */ boss?: boolean; /** Only comes when they arrive, so they arrive anew each time. */ fresh?: boolean; /** Hold the click until it is heard, for a beam. */ holds?: boolean }
export interface Entry { key: string; group: string; name: string; /** What is heard here, in a few words. */ says: string; happens: (game: Game) => Happening; alone: Alone; scene: Scene | null }
/** A sound that Claude changed after a comment is asked about again: count its round up, and say what is new. */
type Round = { round: number; says: string; /** The version it begins with. */ take?: string };
const judged = ([begins, today, other]: Heard): string => {
  if (!today && other) return `the game has no sound here yet. ChatGPT listened blind: ${other} of 10 for this one.`;
  if (!today) return begins ? `it begins with the version that won ChatGPT’s blind rounds. Press ${signOf(SOUND_KEYS.compare)} for today’s sound.` : 'today’s sound won ChatGPT’s blind rounds, so it begins with that.';
  const best = begins ? other : today, less = begins ? today : other, whose = begins ? 'this one' : 'today’s sound';
  return best < 6.5 ? `ChatGPT likes no version much yet: ${best} of 10 for ${whose}, ${less} for ${begins ? 'today’s' : 'the new one'}.` : best === less ? `ChatGPT likes both equally: ${best} of 10. It begins with today’s.` : `ChatGPT listened blind: ${best} of 10 for ${whose}, ${less} for ${begins ? 'today’s' : 'the new one'}.`;
};
export const ROUNDS: Readonly<Record<string, Round>> = {
  ...Object.fromEntries(Object.entries(HEARD).map(([key, h]): [string, Round] => [key, { round: 1, says: judged(h), ...(h[0] && { take: h[0] }) }])),
  ...Object.fromEntries(Object.keys(DRY).map((key): [string, Round] => [key, { round: 1, says: 'dry and short now, without bells or notes. The earlier versions are below.', take: 'dry' }])),
  ...Object.fromEntries(Object.keys(OWN).map((key): [string, Round] => [key, { round: 2, says: 'made anew as one whole sound, after your answers of 31 December. The earlier versions are below.', take: 'own' }])),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].flatMap((move): [string, Round][] => [
    [`swing.moonsliver.${move}`, { round: 2, take: 'silk', says: 'a gentler swish with a little thin metal in it. Two more versions are below.' }],
    [`hit.moonsliver.${move}`, { round: 3, take: 'cut', says: 'made anew: a quick crack, a cut through leaves and a short thump, all at once. The earlier versions are below.' }],
  ])),
};
export const roundOf = (key: string) => ROUNDS[key]?.round ?? 1;

const ONE = 'imp,still', at = (game: Game) => ({ x: game.position.x, z: game.position.z });
const feelOf = (weapon: WeaponName, element: Element | null = null, pendant: 'yellow_pendant' | 'blue_pendant' | 'white_pendant' = 'yellow_pendant'): Feel => ({ weapon: weapon as Feel['weapon'], offhand: null, pendant, boots: 'leather_boots', joints: {}, ...(element && { turns: [`${element}.weapon` as NonNullable<Feel['turns']>[number]] }) });
const swing = (weapon: WeaponName, move: number) => (game: Game): Happening => ({ t: 'swing', who: game.you, move, weapon });
const hit = (weapon: WeaponName, kind: ImpKind = 'imp') => (game: Game): Happening => ({ t: 'hit', by: game.you, imp: -1, kind, ...at(game), dir: 0, weapon });
const plain: Alone = { move: 0, element: null };

/** Their right click is what reaches a second enemy. */
const THROUGH: readonly WeaponName[] = ['ramhorn_bow', 'cloud_staff', 'edelweiss_spear', 'bloom_staff'];
function ofWeapon(weapon: WeaponName): Entry[] {
  const { moves, then = [] }: Weapon = WEAPONS[weapon], group = ITEMS[weapon as ItemId].name, feel = feelOf(weapon), all: Entry[] = [], last = moves.length - 1, rights = 1 + then.length, name = (i: number) => (i > last ? rights > 1 ? `Right click, stab ${i - last}` : 'Right click' : i === last ? `Hit ${i + 1}, the finisher` : `Hit ${i + 1}`);
  for (let i = 0; i <= last + rights; i++) {
    const scene: Scene | null = i > last && i < last + rights ? null : i > last ? { does: 'right', meet: ONE, feel } : { does: 'combo', move: i, meet: ONE, feel, ...(weapon === 'bloom_staff' && { holds: true }) }, alone = { move: i, element: null };
    all.push({ key: `swing.${weapon}.${i}`, group, name: `${name(i)}: the swing`, says: 'The air and the blade, before it lands.', happens: swing(weapon, i), alone, scene });
    all.push({ key: `hit.${weapon}.${i}`, group, name: `${name(i)}: the blow`, says: 'The moment it lands, without what the enemy or an element adds.', happens: hit(weapon), alone, scene });
  }
  all.push({ key: `hit.${weapon}.next`, group, name: 'Each further enemy in the same swing', says: 'Softer than the first one it hits.', happens: hit(weapon), alone: { ...plain, next: true }, scene: weapon === 'willow_bow' ? null : THROUGH.includes(weapon) ? { does: 'right', meet: 'imp*2,still', feel } : { does: 'combo', meet: 'imp*4,still', feel } });
  const boss = (heavy: boolean): Entry => ({ key: `thud.${weapon}.${heavy ? 'heavy' : 'light'}`, group, name: heavy ? 'A heavy blow on a boss' : 'A blow on a boss', says: 'A deeper thump, because bosses are big.', happens: game => ({ t: 'thud', by: game.you, ...at(game), dir: 0, weapon, heavy }), alone: plain, scene: { does: 'combo', meet: 'seamantis', feel, walks: 1000, boss: true } });
  // Whether a blow counts as heavy goes by its move, and some weapons have only heavy ones.
  if (moves.some(m => !m.charges)) all.push(boss(false));
  if (moves.some(m => m.charges)) all.push(boss(true));
  return all;
}
const isWorn = (element: Element) => (ELEMENT_IDS as readonly string[]).includes(element);
const SWORD = 'moonsliver', sword = feelOf(SWORD);
const you = (key: string, group: string, name: string, says: string, happens: Entry['happens'], scene: Scene | null): Entry => ({ key, group, name, says, happens, alone: plain, scene });


/** What else a weapon makes: with which hit of its combo, or with its right click. */
const MORE: { readonly [W in WeaponName]?: readonly (readonly [key: string, name: string, says: string, does: number | 'right', happens: Entry['happens'], meet?: string])[] } = {
  greatsword: [
    ['scooped', 'Right click: lifting them up', 'Earth tears as the blade comes up under them.', 'right', g => ({ t: 'scooped', by: g.you, ...at(g), dir: 0, many: 2 })],
    ['crashed', 'Right click: they fall down again', 'A heavy thud for each that lands.', 'right', g => ({ t: 'crashed', by: g.you, ...at(g), dir: 0, many: 1 })],
  ],
  acorn_maul: [['drop.leg', 'Right click: something small lands', 'A light knock on the ground.', 'right', g => ({ t: 'drop', ...at(g), weight: 0.45 })]],
  harvest_sickle: [['caught', 'Right click: caught again', 'The thrown sickle is back in your hand.', 'right', g => ({ t: 'caught', by: g.you, ...at(g) })]],
  frostfang: [
    ['turn', 'Right click: each turn of the spin', 'One rush of air for each turn.', 'right', g => ({ t: 'turn', by: g.you, ...at(g), dir: 0, n: 1, of: 6 })],
    ['turn.last', 'Right click: the spin ends', 'The blade comes to rest.', 'right', g => ({ t: 'turn', by: g.you, ...at(g), dir: 0, n: 6, of: 6 })],
  ],
  bellringer: [['toll', 'The bell rings', 'With the finisher and the right click.', 2, g => ({ t: 'toll', by: g.you, ...at(g), dir: 0, n: 0 })]],
  bloom_staff: [
    ...[0, 1, 2].map(n => [`pulse.${n}`, `Pulse ${n + 1}`, 'One of the three pulses of its beam.', 0, (g: Game): Happening => ({ t: 'pulse', who: g.you, n })] as const),
    ['healed', 'Somebody is healed', 'The same for every weapon that heals.', 'right', g => ({ t: 'healed', who: g.you })],
  ],
  cloud_staff: [
    ['wave.small', 'The small wave of light', 'Leaves the staff with hit 1.', 0, g => ({ t: 'wave', by: g.you, ...at(g), dir: 0, n: 0 })],
    ['wave.large', 'The large wave of light', 'Leaves the staff with the finisher and the right click.', 1, g => ({ t: 'wave', by: g.you, ...at(g), dir: 0, n: 1 })],
  ],
  nightglass_shield: [
    ['cracks', 'A hit on you cracks it', 'A little higher with each crack, up to five. You hear the first here.', 0, g => ({ t: 'cracks', by: g.you, ...at(g), dir: 0, n: 1 }), 'imp'],
    ['lets-out', 'The finisher lets the light out', 'Stronger with each crack. Alone you hear it with all five.', 2, g => ({ t: 'lets-out', by: g.you, ...at(g), dir: 0, n: 5 }), 'imp'],
    ['sends', 'Right click: its ghost flies out', '', 'right', g => ({ t: 'sends', by: g.you, ...at(g), dir: 0, n: 0 })],
    ['comes', 'Right click again: you dash to it', '', 'right', g => ({ t: 'comes', by: g.you, ...at(g), dir: 0, n: 0 })],
    ['arrives', 'You get to it, and it breaks', '', 'right', g => ({ t: 'arrives', by: g.you, ...at(g), dir: 0, n: 0 })],
    ['pops', 'You hit somebody it marked', '', 0, g => ({ t: 'pops', by: g.you, ...at(g), dir: 0, n: 0 }), 'imp'],
  ],
  moonwood_lantern: [
    ['hop', 'One stroke across the strings', 'The chord of its song, one for each stroke. The bounces are silent.', 0, g => ({ t: 'hop', by: g.you, ...at(g), song: 0, n: 0 })],
    ['song', 'Right click: on to the next song', 'Its chord.', 'right', g => ({ t: 'song', by: g.you, ...at(g), song: 1, n: 0 })],
    ['chorus', 'Right click after Shift: the strong song for everyone', '', 'right', g => ({ t: 'chorus', by: g.you, ...at(g), song: 0, n: 0 })],
  ],
  storm_staff: [
    ['shot', 'Right click: the magic bolt leaves', 'Shown at half strength when you hear it alone.', 'right', g => ({ t: 'shot', by: g.you, ...at(g), dir: 0, n: 5 })],
    ['lands', 'Right click: the magic bolt hits', 'Shown at half strength when you hear it alone.', 'right', g => ({ t: 'lands', by: g.you, ...at(g), dir: 0, n: 5 })],
  ],
  acorn_shield: [
    ['thrown', 'Right click: the shield flies', 'The same for both shields.', 'right', g => ({ t: 'thrown', by: g.you, ...at(g), dir: 0, item: 'acorn_shield' })],
    ['turned', 'Right click: the shield turns around', 'The same for both shields.', 'right', g => ({ t: 'turned', by: g.you, ...at(g), dir: 0, item: 'acorn_shield' })],
    ['shield-caught', 'Right click: the shield is back', 'The same for both shields.', 'right', g => ({ t: 'shield-caught', by: g.you, ...at(g), dir: 0, item: 'acorn_shield' })],
  ],
};
type Shot = Extract<Happening, { t: 'bow' }>['does'];
const arrow = (does: Shot, name: string, says: string, weapon: WeaponName, by: number | 'right', n = 1): Entry => you(`bow.${does}`, weapon === 'emberwood_crossbow' ? ITEMS[weapon].name : 'Arrows of both bows', name, says, g => ({ t: 'bow', does, by: g.you, ...at(g), dir: 0, n }), with_(weapon, by));
function with_(weapon: WeaponName, does: number | 'right', meet = 'imp*2,still'): Scene { return does === 'right' ? { does, meet, feel: feelOf(weapon) } : { does: 'combo', move: does, meet, feel: feelOf(weapon), ...(weapon === 'bloom_staff' && { holds: true }) }; }

/** One sound of an enemy or a boss, and the attack that brings it (rules/features/one-attack.ts). Without one it is only heard alone, and with '+' somebody has to fight back. */
type Theirs = readonly [key: string, name: string, attack: string, says?: string];
const SMALL: { readonly [K in ImpKind]?: readonly Theirs[] } = {
  imp: [['wind', 'Warning before it attacks', 'pounce'], ['slash', 'Slashes', 'pounce'], ['peek', 'Between two slashes', 'pounce'], ['tired', 'Out of breath', 'pounce'], ['crouch', 'An Elite gets ready to leap after you', ''], ['spring', 'An Elite leaps after you', '']],
  cub: [['peek', 'Runs at you', 'rush'], ['slash', 'Slashes', 'rush'], ['tired', 'Out of breath', 'rush']],
  hive: [['wind', 'Warning before it flings honey', 'fling'], ['pounce', 'Flings honey', 'fling'], ['tired', 'Out of breath', 'fling'], ['swell', 'Swells up', ''], ['scoot', 'Scoots off', ''], ['dizzy', 'Dizzy', '']],
  totter: [['gather', 'Climbs up into a stack', '!slam'], ['wind', 'Warning before it slams down', 'slam'], ['pounce', 'Comes down', 'slam'], ['crouch', 'Creaks before the second slam', 'slam'], ['bounce', 'Bounces', 'slam'], ['tired', 'Out of breath', 'slam']],
  whirl: [['wind', 'Warning before it spins', 'spin'], ['rush', 'Spins after you', 'spin'], ['slash', 'Knocked out of its spin', '+'], ['tired', 'Out of breath', 'spin']],
  bellstilt: [['wind', 'Warning before its poison cloud', 'cloud'], ['pounce', 'Comes down', 'cloud'], ['tired', 'Out of breath', 'cloud'], ['topple', 'Falls over', '+']],
  fleecer: [['lurk', 'Plays a sheep', ''], ['wind', 'Warning before it leaps', 'leaps'], ['pounce', 'Leaps', 'leaps'], ['tired', 'Out of breath', 'leaps'], ['snarl', 'Growls before it bites', '+'], ['snap', 'Bites', '+']],
  oompaw: [['brace', 'An Elite breathes in and pulls you closer', ''], ['toot', 'An Elite’s burst of air', ''], ['wind', 'Breathes in before its blast', 'blast'], ['plug', 'Its horn is plugged', ''], ['topple', 'Falls over', ''], ['scoot', 'Slides away from you', '']],
  moletain: [['emerge', 'Comes out of the ground', 'row'], ['wind', 'Warning before its slap', 'row'], ['slap', 'Slaps the ground', 'row'], ['tired', 'Out of breath', 'row'], ['dive', 'Digs itself in', 'row'], ['crouch', 'Gets ready to jump out', 'fence'], ['spring', 'Jumps out', 'fence'], ['dizzy', 'Dizzy', 'fence']],
  netter: [['wind', 'Warning before its net', 'net'], ['pounce', 'Throws the net', 'net'], ['snarl', 'Picks up a rock', 'rock'], ['snap', 'Throws the rock', 'rock'], ['tired', 'Out of breath', 'rock']],
  thistlurk: [['peek', 'Sees you', 'whirl'], ['slash', 'Whirls along its line', 'whirl'], ['tired', 'Out of breath', 'whirl']],
  mender: [['swell', 'Its beam starts', ''], ['tumble', 'Twirls its staff', ''], ['plug', 'The blow and its healing wave', ''], ['toot', 'Heals a friend', '']],
  huffball: [['wind', 'Warning before it stings', 'sting'], ['slash', 'Stings', 'sting'], ['tired', 'Out of breath', 'sting'], ['swell', 'Reaches out with its tentacles', '!hold'], ['crouch', 'Gets ready to leap', '!leap'], ['spring', 'Leaps', '!leap']],
  prismhorn: [['wind', 'Warning before its charge', 'charge'], ['pounce', 'Charges', 'charge'], ['tired', 'Out of breath', 'charge'], ['peel', 'Breaks up into several', 'shells'], ['scoot', 'Scoots away', 'shells'], ['rush', 'Runs around you', 'shells'], ['gather', 'Comes together again', 'shells']],
  drizzlepot: [['swell', 'Fills up', 'pool'], ['toot', 'Sprays', 'pool'], ['tired', 'Out of breath', '+'], ['brace', 'Fills up for its big wave', '+'], ['snarl', 'Angry gurgle', '+'], ['wind', 'Warning before it bursts out', ''], ['blow', 'Bursts out', ''], ['crouch', 'Gurgles higher and higher', ''], ['snap', 'Splashes down', '']],
  barkguard: [['crouch', 'Gets ready to run you over', '!rush'], ['spring', 'Runs you over', '!rush'], ['wind', 'Warning before its shield comes down', 'slam'], ['slash', 'Slams its shield down', 'slam'], ['tired', 'Out of breath', 'slam']],
};
/** What everyone does with one sound of their own, not each kind. */
const THEIRS: readonly (readonly [key: string, name: string, says: string, happens: Entry['happens'], meet: string | null])[] = [
  ['crag.blast', 'The Oompaw’s lightning blast', 'A blare with a crack on top.', g => ({ t: 'crag', sound: 'blast', ...at(g) }), 'oompaw,only.oompaw.blast'],
  ['crag.crack', 'Stones crack the ground', 'Before the Moletain’s stones come up.', g => ({ t: 'crag', sound: 'crack', ...at(g) }), 'moletain,only.moletain.row'],
  ['crag.rise', 'A stone comes up', 'Once for each stone of the row or fence.', g => ({ t: 'crag', sound: 'rise', ...at(g) }), 'moletain,only.moletain.row'],
  ['crag.crumble', 'A stone falls apart', '', g => ({ t: 'crag', sound: 'crumble', ...at(g) }), 'moletain,only.moletain.fence'],
  ['crag.bounce', 'A blast is thrown back', '', g => ({ t: 'crag', sound: 'bounce', ...at(g) }), null],
  ['fume', 'Poison slips out', 'Little puffs before the Bellstilt’s cloud, louder towards the end.', g => ({ t: 'fume', much: 0.8, ...at(g) }), 'bellstilt,only.bellstilt.cloud'],
  ['slam', 'Something heavy comes down', 'Such as the Bellstilt with its poison cloud.', g => ({ t: 'slam', ...at(g) }), 'bellstilt,only.bellstilt.cloud'],
];
const GIANTS = {
  wartlock: [['roar', 'Bursts out of its shell and roars', ''], ['grumble', 'Grumbles in its shell', ''], ['claw', 'Sweeps with its claw', 'slash'], ['smash', 'Smashes the ground', 'smash'], ['rush', 'Rushes at you', 'dash'], ['gathers', 'Gathers fire in its staff', 'fire'], ['throws', 'Throws a fireball', 'fire'], ['pours', 'Fire leaves its staff', 'rain'], ['bursts', 'A fireball goes off', 'fire'], ['great', 'The great fire comes down', 'great'], ['quenched', 'The great fire is put out', '']],
  seamantis: [['snips', 'Appears', '!swat'], ['swoosh', 'Sweeps', 'swat', 'The Tollstorm uses this one too.'], ['snip', 'Cuts', 'snip'], ['leap', 'Jumps', 'pounce', 'The Tollstorm uses this one too.'], ['thud', 'Lands', 'pounce', 'The Tollstorm uses this one too.'], ['stitch', 'Sews', 'sew'], ['thread', 'Ties you to a button', 'tie'], ['fray', 'The thread frays', ''], ['snap', 'The thread snaps', ''], ['untied', 'You are untied', ''], ['jam', 'Her scissors jam', ''], ['shade', 'Cuts your shadow loose', 'shade'], ['huff', 'Gives up with a huff', ''], ['wings', 'Flies off', '']],
  bellwether: [['bleat', 'Bleats', '!butt'], ['gallop', 'Charges', 'charge'], ['skid', 'Skids to a stop', ''], ['crash', 'Crashes down', 'leap'], ['rumble', 'Boulders rumble', '!butt'], ['bell', 'Its bell', 'toll'], ['zap', 'Lightning strikes', 'leap'], ['crackle', 'Lightning runs along the ground', 'fork'], ['storm', 'The storm gathers', 'burst'], ['baa', 'A lamb', 'shed'], ['soft', 'You hit a lamb', '']],
} as const satisfies Record<string, readonly Theirs[]>;
function theirs(of: FoeId, attack: string): Scene | null {
  const fresh = attack.startsWith('!'), id = attack.replace('!', ''), boss = isGiant(of); if (!id) return null;
  if (id === '+') return { does: 'combo', meet: `${of}`, feel: sword };
  if (!attacksOf(of).some(([one]) => one === id)) throw new Error(`${of}.${id}`);
  return { does: 'wait', meet: `${of},only.${of}.${id}`, feel: sword, ...(boss && { boss, walks: 1000 }), ...(fresh && { fresh }) };
}
const ofKind = (kind: ImpKind): Entry[] => (SMALL[kind] ?? []).map(([state, name, attack, says = '']) => you(`${state}.${kind}`, plainOf(kind).one, name, says, g => ({ t: state, kind, imp: -1, ...at(g) } as unknown as Happening), theirs(kind, attack)));
const ofGiant = (id: keyof typeof GIANTS): Entry[] => (GIANTS[id] as readonly Theirs[]).map(([sound, name, attack, says = '']) => {
  const own = id === 'wartlock' && (sound === 'roar' || sound === 'grumble'), type = own ? sound : id === 'wartlock' ? 'wartlock' : 'boss', key = own ? sound : `${type}.${sound}`;
  return you(key, GIANT_NAMES[id], name, NEW.has(key) ? 'New: the game has no sound here yet.' : says, g => ({ t: type, sound, ...at(g) } as Happening), theirs(id, attack));
});
const TONIGHT = 'New tonight', spell = (board: 'claw' | 'whirlwind' | 'sunbeam'): Scene => ({ does: 'combo', meet: 'imp*4,still', feel: { ...sword, board } });
const WEAPONS_SHOWN = CHOICES.weapon.filter(weapon => weapon !== SWORD) as readonly WeaponName[];

const SCENES: readonly (readonly [sound: SceneSound, name: string, says: string, scene: Scene | null])[] = [
  ['claw', 'Spell: Shadow Claw', 'Three claws tear at one enemy.', spell('claw')],
  ['whirlwind', 'Spell: Whirlwind', 'A whirl of wind around an enemy.', spell('whirlwind')],
  ['sunbeam', 'Spell: Sunbeam', 'Light falls on an enemy.', spell('sunbeam')],
  ['nick', 'Elites: a quick small hit', 'Comes about once a second from each strong enemy, so it is soft.', { does: 'wait', meet: 'imp.elite', feel: sword, dread: true }],
  ['fling', 'Elites: a small light or petal flies at you', 'From those that shoot.', { does: 'wait', meet: 'netter.elite', feel: sword, dread: true }],
  ['scratch', 'Elites: the small hit reaches you', '', { does: 'wait', meet: 'imp.elite', feel: sword, dread: true }],
  ['sip', 'Huffball: it drinks from you', 'Once for each gulp while it holds you.', theirs('huffball', '!hold')],
  ['torn', 'Huffball: a tentacle comes off you', 'When you get far enough away.', null],
  ['storm', 'A storm door sinks open', 'The door to a late boss’s camp, and the gate inside.', null],
  ['gate', 'A camp’s gate of stakes falls', '', null],
  ['cleared', 'A camp is beaten', 'As the last enemy falls. The chest has its own sound after that.', null],
  ['ice', 'The Frozen Five: a blow on the ice', 'Five of them open a block.', null],
  ['shatter', 'The Frozen Five: the ice bursts', 'One of the five comes out.', null],
  ['tug', 'Pulling a plant: the grab, and as it begins to give way', 'Twice for each plant.', null],
  ['out', 'Pulling a plant: it comes out', '', null],
  ['level', 'A new level', 'As your patchwork opens over the shrine.', null],
  ['sewn', 'The new pocket is sewn on', 'Half a second after that.', null],
  ['pick', 'Choosing an outfit: you look at one', '', null],
  ['wear', 'Choosing an outfit: you put it on', '', null],
  ['spool', 'Golden Thread: it leaves your hand', '', null],
  ['stitch', 'Golden Thread: each half turn around you', 'Six to twelve times, each higher than the one before.', null],
  ['tighten', 'Golden Thread: it pulls tight', 'Runs into the next one.', null],
  ['threaded', 'Golden Thread: it is in you', 'You burst open and come down stronger.', null],
  ['unwound', 'Golden Thread: it falls off you', 'When you walk off or are hit.', null],
];
const BIG: readonly Entry[] = [
  you('slash.cub.big', TONIGHT, 'Elite Thistle cub: its long last slash', 'It draws back for most of a second, then tears far ahead.', g => ({ t: 'slash', kind: 'cub', imp: -1, ...at(g), big: true } as unknown as Happening), { does: 'wait', meet: 'cub.elite', feel: sword, dread: true }),
  you('slash.thistlurk.big', TONIGHT, 'Elite Thistlurk: it whirls back', 'Straight back along the way that it came.', g => ({ t: 'slash', kind: 'thistlurk', imp: -1, ...at(g), big: true } as unknown as Happening), { does: 'wait', meet: 'thistlurk.elite', feel: sword, dread: true }),
];
/** What else came with them, and stands in its place among the weapons and enemies. */
const isTonight = (key: string) => /\.(nightglass_\w+|moonwood_lantern|emberwood_greatbow|barkguard|huffball|prismhorn)(\.|$)/.test(key) || ['hop', 'song', 'chorus', 'cracks', 'lets-out', 'sends', 'comes', 'arrives', 'pops', 'bow.bolt', 'bow.huge', 'bow.bursts', 'bow.winds', 'bow.hops', 'crouch.imp', 'spring.imp', 'brace.oompaw', 'toot.oompaw'].includes(key);
const SCARY: Readonly<Record<string, string>> = { 'crouch.imp': 'imp.elite', 'spring.imp': 'imp.elite', 'brace.oompaw': 'oompaw.elite', 'toot.oompaw': 'oompaw.elite' };
const named = ({ group, name }: Entry): string => { const all = group === 'Enemies' ? name : `${group}: ${name.startsWith('An Elite') ? name : name[0]!.toLowerCase() + name.slice(1)}`; return all[0]!.toUpperCase() + all.slice(1); };
const USUAL: readonly Entry[] = [
  ...ofWeapon(SWORD),
  you('feather', 'Silver Sword', 'The feather of light from the finisher', 'It leaves the sword as the last hit lands.', g => ({ t: 'feather', by: g.you, ...at(g), dir: 0, n: 0 }), { does: 'combo', move: WEAPONS[SWORD].moves.length - 1, meet: ONE, feel: sword }),
  ...(Object.keys(POWERS) as Element[]).map((element): Entry => ({ key: `element.${element}`, group: 'Elements', name: POWERS[element].name, says: `What this element adds to a swing and a blow. The same on every weapon.${isWorn(element) ? '' : ' No gear has it yet, so there is no fight to hear it in.'}`, happens: hit(SWORD), alone: { move: 0, element }, scene: !isWorn(element) ? null : { does: 'combo', move: 0, meet: ONE, feel: feelOf(SWORD, element) } })),
  you('dash', 'You', 'Dash', 'Your dash, with nothing on it.', g => ({ t: 'dash', who: g.you }), { does: 'dash', meet: 'none', feel: sword }),
  you('kick', 'You', 'The ring of your boots hits', 'Boots with an element, at the end of a dash. Once, however many enemies it meets.', g => ({ t: 'kick', by: g.you, imp: -1, kind: 'imp', ...at(g), dir: 0, element: 'radiance', among: 1, first: true }), null),
  you('release.yellow', 'You', 'Shift with the yellow pendant: Rush', 'The energy leaves the pendant and reaches the weapon.', g => ({ t: 'release', who: g.you, kind: 'yellow', again: false }), { does: 'shift', meet: ONE, feel: sword }),
  you('release.blue', 'You', 'Shift with the blue pendant: Surge', 'Deeper and slower than Rush.', g => ({ t: 'release', who: g.you, kind: 'blue', again: false }), { does: 'shift', meet: ONE, feel: feelOf(SWORD, null, 'blue_pendant') }),
  you('release.white', 'You', 'Shift with the white pendant: Flit', 'You get light. The dashes after it have a sound of their own.', g => ({ t: 'release', who: g.you, kind: 'white', again: false }), { does: 'shift', meet: ONE, feel: feelOf(SWORD, null, 'white_pendant') }),
  you('bit', 'You', 'You are hurt', 'An enemy hits you. In the fight it takes a few seconds until one does.', g => ({ t: 'bit', who: g.you, dir: 0 }), { does: 'wait', meet: 'cub,only.cub.rush', feel: sword }),
  you('release.yellow.again', 'You', 'Shift with the yellow pendant, pressed again', 'Only the ring at the end of Rush.', g => ({ t: 'release', who: g.you, kind: 'yellow', again: true }), null),
  you('release.blue.again', 'You', 'Shift with the blue pendant, pressed again', 'Only the ring at the end of Surge.', g => ({ t: 'release', who: g.you, kind: 'blue', again: true }), null),
  you('fell', 'You', 'You lose your last heart', '', g => ({ t: 'fell', who: g.you, dir: 0 }), null),
  you('flop', 'You', 'You land on the ground', 'After your last heart.', g => ({ t: 'flop', who: g.you, ...at(g) }), null),
  you('woke', 'You', 'You are back', '', g => ({ t: 'woke', who: g.you }), null),
  you('clink', 'You', 'Your blow does nothing', 'A thick skin or a shell stops it.', g => ({ t: 'clink', by: g.you, ...at(g), dir: 0, weapon: SWORD, heavy: false }), null),
  you('block', 'You', 'A blow on you is stopped whole', '', g => ({ t: 'block', by: g.you, ...at(g), dir: 0, weapon: SWORD, heavy: false }), null),
  you('fizzle', 'You', 'Nothing comes out', 'A beam or healing that finds nobody.', g => ({ t: 'fizzle', who: g.you, part: 1 }), null),
  you('echo', 'Patches', 'A ghost of you strikes', '', g => ({ t: 'echo', who: g.you, ...at(g), heavy: 0.4 }), null),
  you('cast', 'Patches', 'A fireball leaves you', '', g => ({ t: 'cast', who: g.you }), null),
  you('boom', 'Patches', 'A fireball goes off', '', g => ({ t: 'boom', ...at(g), by: g.you }), null),
  you('bolt.small', 'Patches', 'A lightning bolt', '', g => ({ t: 'bolt', by: g.you, ...at(g), dir: 0, n: 1 }), null),
  you('bolt.large', 'Patches', 'A lightning bolt that jumps on', '', g => ({ t: 'bolt', by: g.you, ...at(g), dir: 0, n: 3 }), null),
  you('reaps', 'Patches', 'Your shadow, grown large, cuts through its target', 'A heavy blade far down, and air.', g => ({ t: 'reaps', by: g.you, ...at(g), much: 0.6 }), null),
  you('drum', 'Patches', 'A wave of energy around you', '', g => ({ t: 'drum', by: g.you, ...at(g), reach: 3 }), null),
  ...IMP_KIND_IDS.map(kind => you(`beaten.${kind}`, 'Enemies', `${plainOf(kind).one} falls`, 'Comes on top of the last blow.', g => ({ t: 'beaten', by: g.you, imp: -1, kind, ...at(g), dir: 0, weapon: SWORD }), { does: 'combo', meet: kind, feel: sword })),
  you('tuft', 'Enemies', 'It leaves something behind', 'Comes a moment after it is beaten.', g => ({ t: 'tuft', who: g.you, ...at(g), item: 'thistle_tuft' }), null),
  you('drop', 'Enemies', 'A boss falls down', 'Its whole weight.', g => ({ t: 'drop', ...at(g), weight: 1 }), null),
  ...IMP_KIND_IDS.map((kind): Entry => { const { one: name } = plainOf(kind); return { key: `body.${kind}`, group: 'Enemies', name: `${name}: what comes off it`, says: 'What this enemy adds to every blow, such as leaves or wood.', happens: hit(SWORD, kind), alone: plain, scene: { does: 'combo', move: 0, meet: `${kind},still`, feel: sword } }; }),
  ...IMP_KIND_IDS.flatMap(ofKind),
  ...THEIRS.map(([key, name, says, happens, meet]) => you(key, 'Enemies', name, says, happens, meet ? { does: 'wait', meet, feel: sword } : null)),
  ...ofGiant('wartlock'), ...ofGiant('seamantis'), ...ofGiant('bellwether'),
  ...WEAPONS_SHOWN.flatMap(weapon => [...ofWeapon(weapon), ...(MORE[weapon] ?? []).map(([key, name, says, does, happens, meet]) => you(key, ITEMS[weapon as ItemId].name, name, says, happens, with_(weapon, does, meet)))]),
  arrow('quick', 'A quick arrow', 'Both bows, with their first two hits.', 'willow_bow', 0), arrow('fan', 'Several arrows at once', '', 'willow_bow', 'right'), arrow('twin', 'Two arrows at once', '', 'ramhorn_bow', 1), arrow('ray', 'One long bright arrow', '', 'willow_bow', 2), arrow('pierce', 'An arrow goes through someone', 'A step higher with each enemy.', 'willow_bow', 0), arrow('stick', 'An arrow stays stuck', '', 'ramhorn_bow', 'right'),
  arrow('bolt', 'a quick bolt is shot', 'Five in a row.', 'emberwood_crossbow', 0), arrow('huge', 'the huge bolt is shot', '', 'emberwood_crossbow', 5), arrow('bursts', 'the huge bolt bursts', '', 'emberwood_crossbow', 5), arrow('winds', 'a click of the crank', 'Several while it is wound again.', 'emberwood_crossbow', 5), arrow('hops', 'right click: hop back and three bolts', '', 'emberwood_crossbow', 'right'),
  arrow('finale', 'Emberwood Greatbow: the third arrow', 'With everything they have.', 'emberwood_greatbow', 2), arrow('roots', 'Emberwood Greatbow, right click: the pull', 'A breath drawn in.', 'emberwood_greatbow', 'right'), arrow('slams', 'Emberwood Greatbow, right click: everyone is on the line', 'And held there.', 'emberwood_greatbow', 'right'),
];
export const ENTRIES: readonly Entry[] = [
  ...SCENES.map(([sound, name, says, scene]) => you(`scene.${sound}`, TONIGHT, name, `${says}${NEW.has(`scene.${sound}`) ? ' The game has no sound here yet.' : ' The game borrows a boss’s sound for it.'}`.trim(), g => ({ t: 'scene', sound, ...at(g) }), scene)),
  ...BIG, ...USUAL.filter(e => isTonight(e.key)).map(e => ({ ...e, group: TONIGHT, name: named(e), ...(SCARY[e.key] && { scene: { does: 'wait' as const, meet: SCARY[e.key]!, feel: sword, dread: true } }) })),
  ...USUAL.filter(e => !isTonight(e.key)),
];
