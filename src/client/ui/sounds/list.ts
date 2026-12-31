// Every sound that the sound lab goes through (?test=sound), and how to hear each in a real fight. A new sound of a fight gets a line here.
import type { Game } from '../../game';
import type { Happening } from '../../fight';
import type { Element } from '../../pack/look';
import { WEAPONS, type WeaponName } from '../../../rules/features/combat';
import { IMP_KIND_IDS, plainOf, type ImpKind } from '../../../rules/features/kinds';
import type { Feel } from '../../../rules/features/feel-try';
import { ITEMS, type ItemId } from '../../../rules/items';
import type { Alone } from '../features/combat-sounds';
import { POWERS } from '../../makings/matter';

/** How to bring it about: hold the left click until this hit of the combo, or press something once. wait: only stand there. */
export interface Scene { does: 'combo' | 'right' | 'shift' | 'dash' | 'wait'; move?: number; /** Whom you meet, as in the feel lab (crowdOf). */ meet: string; feel: Feel; /** Walk up to it first, for so many milliseconds. */ walks?: number }
export interface Entry { key: string; group: string; name: string; /** What is heard here, in a few words. */ says: string; happens: (game: Game) => Happening; alone: Alone; scene: Scene | null }
/** A sound that Claude changed after a comment is asked about again: count its round up, and say what is new. */
export const ROUNDS: Readonly<Record<string, { round: number; says: string }>> = {};
export const roundOf = (key: string) => ROUNDS[key]?.round ?? 1;

const ONE = 'imp,still', at = (game: Game) => ({ x: game.position.x, z: game.position.z });
const feelOf = (weapon: WeaponName, element: Element | null = null, pendant: 'yellow_pendant' | 'blue_pendant' = 'yellow_pendant'): Feel => ({ weapon: weapon as Feel['weapon'], offhand: null, pendant, boots: 'leather_boots', joints: {}, ...(element && { turns: [`${element}.weapon` as NonNullable<Feel['turns']>[number]] }) });
const swing = (weapon: WeaponName, move: number) => (game: Game): Happening => ({ t: 'swing', who: game.you, move, weapon });
const hit = (weapon: WeaponName, kind: ImpKind = 'imp') => (game: Game): Happening => ({ t: 'hit', by: game.you, imp: -1, kind, ...at(game), dir: 0, weapon });
const plain: Alone = { move: 0, element: null };

function ofWeapon(weapon: WeaponName): Entry[] {
  const { moves } = WEAPONS[weapon], group = ITEMS[weapon as ItemId].name, feel = feelOf(weapon), all: Entry[] = [], last = moves.length - 1, name = (i: number) => (i > last ? 'Right click' : i === last ? `Hit ${i + 1}, the finisher` : `Hit ${i + 1}`);
  for (let i = 0; i <= last + 1; i++) {
    const scene: Scene = i > last ? { does: 'right', meet: ONE, feel } : { does: 'combo', move: i, meet: ONE, feel }, alone = { move: i, element: null };
    all.push({ key: `swing.${weapon}.${i}`, group, name: `${name(i)}: the swing`, says: 'The air and the blade, before it lands.', happens: swing(weapon, i), alone, scene });
    all.push({ key: `hit.${weapon}.${i}`, group, name: `${name(i)}: the blow`, says: 'The moment it lands, without what the enemy or an element adds.', happens: hit(weapon), alone, scene });
  }
  all.push({ key: `hit.${weapon}.next`, group, name: 'Each further enemy in the same swing', says: 'Softer than the first one it hits.', happens: hit(weapon), alone: { ...plain, next: true }, scene: { does: 'combo', meet: 'imp*4,still', feel } });
  const boss = (heavy: boolean): Entry => ({ key: `thud.${weapon}.${heavy ? 'heavy' : 'light'}`, group, name: heavy ? 'The finisher on a boss' : 'A blow on a boss', says: 'A deeper thump, because bosses are big.', happens: game => ({ t: 'thud', by: game.you, ...at(game), dir: 0, weapon, heavy }), alone: plain, scene: { does: 'combo', meet: 'seamantis', feel, walks: 1000 } });
  all.push(boss(false), boss(true));
  return all;
}
const SWORD = 'moonsliver', sword = feelOf(SWORD);
const you = (key: string, group: string, name: string, says: string, happens: Entry['happens'], scene: Scene | null): Entry => ({ key, group, name, says, happens, alone: plain, scene });

export const ENTRIES: readonly Entry[] = [
  ...ofWeapon(SWORD),
  you('feather', 'Silver Sword', 'The feather of light from the finisher', 'It leaves the sword as the last hit lands.', g => ({ t: 'feather', by: g.you, ...at(g), dir: 0, n: 0 }), { does: 'combo', move: WEAPONS[SWORD].moves.length - 1, meet: ONE, feel: sword }),
  ...(Object.keys(POWERS) as Element[]).map((element): Entry => ({ key: `element.${element}`, group: 'Elements', name: POWERS[element].name, says: 'What this element adds to a swing and a blow. The same on every weapon.', happens: hit(SWORD), alone: { move: 0, element }, scene: { does: 'combo', move: 0, meet: ONE, feel: feelOf(SWORD, element) } })),
  you('dash', 'You', 'Dash', 'Your dash, with nothing on it.', g => ({ t: 'dash', who: g.you }), { does: 'dash', meet: 'none', feel: sword }),
  you('release.yellow', 'You', 'Shift with the yellow pendant: Rush', 'The energy leaves the pendant and reaches the weapon.', g => ({ t: 'release', who: g.you, kind: 'yellow', again: false }), { does: 'shift', meet: ONE, feel: sword }),
  you('release.blue', 'You', 'Shift with the blue pendant: Surge', 'Deeper and slower than Rush.', g => ({ t: 'release', who: g.you, kind: 'blue', again: false }), { does: 'shift', meet: ONE, feel: feelOf(SWORD, null, 'blue_pendant') }),
  you('bit', 'You', 'You are hurt', 'An enemy hits you. In the fight it takes a few seconds until one does.', g => ({ t: 'bit', who: g.you, dir: 0 }), { does: 'wait', meet: 'cub,only.cub.rush', feel: sword }),
  you('beaten', 'Enemies', 'An enemy is beaten', 'Comes on top of the last blow.', g => ({ t: 'beaten', by: g.you, imp: -1, kind: 'imp', ...at(g), dir: 0, weapon: SWORD }), { does: 'combo', meet: 'imp', feel: sword }),
  ...IMP_KIND_IDS.map((kind): Entry => { const { one: name } = plainOf(kind); return { key: `body.${kind}`, group: 'Enemies', name: `${name}: what comes off it`, says: 'What this enemy adds to every blow, such as leaves or wood.', happens: hit(SWORD, kind), alone: plain, scene: { does: 'combo', move: 0, meet: `${kind},still`, feel: sword } }; }),
];
