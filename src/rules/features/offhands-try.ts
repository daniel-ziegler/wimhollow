// A clearing for trying weapons and off-hands alone, with any main hand, pendant and patch. A server never calls this.
import type { Adventure } from '../adventure';
import { isBow, isQuiver, itemInfo, takesBoth, wearOf, type ItemId } from '../items';
import { SPIRIT } from '../spirit';
import type { WorldMap } from '../map';
import type { Board, Placed } from '../patchwork';
import { far } from '../numbers';
import { WITH_NEEDLE } from '../teaches';
import type { Player } from '../world';
import { backAt } from './bosses/boss';
import { boardWith } from './build';
import { canFight, healthOf, impsIn, isDown, removeImp, spawnFoe } from './combat';
import { grudgesOf } from './grudges';
import { heal } from './healing';
import type { Imp } from './imps';
import type { ImpKind } from './kinds';
import { lay, liftPockets } from './patchwork';
import { endToad, wakeToad } from './toad';

/** The glade of the Seamantis, the widest meadow without trees in front of it. She stays away. On empty land, its middle. */
export const clearingOf = ({ mantis = { x: 86, z: 98 }, empty, spawn }: { mantis?: { x: number; z: number } } & Pick<WorldMap, 'empty' | 'spawn'>) => (empty ? spawn : { x: mantis.x + 1.5, z: mantis.z - 4.5 });
export const FOES = { imps: ['imp', 'imp', 'imp', 'imp', 'imp', 'imp', 'imp'], mixed: ['cub', 'imp', 'hive', 'imp'], wartlock: [] } as const satisfies Record<string, readonly ImpKind[]>;
export type FoesName = keyof typeof FOES;
/** What can be chosen. null: nothing there. */
export const CHOICES = {
  offhand: [null, 'acorn_shield', 'silver_knives', 'wooden_quiver'],
  // The first tier, and then the second.
  weapon: ['thorn_sword', 'greatsword', 'acorn_maul', 'willow_bow', 'harvest_sickle', 'bloom_staff', 'moonsliver', 'nightglass_daggers', 'nightglass_halberd', 'frostfang', 'bellringer', 'ramhorn_bow', 'emberwood_crossbow', 'emberwood_greatbow', 'cloud_staff', 'moonwood_lantern', 'edelweiss_spear', 'storm_staff', 'acorn_shield', 'silver_shield', 'nightglass_shield'],
  pendant: [null, 'fire_pendant', 'lightning_pendant', 'life_pendant', 'yellow_pendant', 'blue_pendant', 'white_pendant'],
  patch: [null, 'bramble_thorn', 'quick_feather', 'puffcap', 'twin_cherry', 'balm_leaf', 'buckle', 'queen_bee', 'firefly'],
} as const satisfies Record<string, readonly (ItemId | null)[]>;
/** Those that fit the kind of gear that is on (rules/spirit.ts). */
export const choicesNow = <K extends keyof typeof CHOICES>(key: K) => (CHOICES[key] as readonly (typeof CHOICES)[K][number][]).filter(item => !item || key === 'patch' || (key === 'pendant' ? SPIRIT.on === !!itemInfo(item).energy : wearOf(item) === key));
export type Choice = { -readonly [K in keyof typeof CHOICES]: (typeof CHOICES)[K][number] };
/** Whoever tries a bow gets a quiver with it, and with the next weapon their off-hand from before. `shelved` keeps that. An off-hand that they pick themselves stays, to see that a bow doesn't shoot then. */
export function withQuiver<T extends Pick<Choice, 'weapon' | 'offhand'>>(next: T, was: Pick<Choice, 'weapon' | 'offhand'>, shelved: { offhand: Choice['offhand'] }): T {
  if (SPIRIT.on) return next;
  if (isBow(next.weapon) && !isBow(was.weapon) && !isQuiver(next.offhand)) { shelved.offhand = next.offhand; return { ...next, offhand: 'wooden_quiver' }; }
  return isBow(was.weapon) && !isBow(next.weapon) && isQuiver(next.offhand) ? { ...next, offhand: shelved.offhand } : next;
}
export interface Trial { foes: FoesName; choice: Choice }
export function trialOf(value: unknown): Trial | null {
  if (typeof value !== 'object' || value === null) return null;
  const { foes, choice } = value as { foes?: unknown; choice?: Record<string, unknown> };
  if (typeof foes !== 'string' || !Object.hasOwn(FOES, foes) || typeof choice !== 'object' || choice === null) return null;
  return Object.entries(CHOICES).every(([key, all]) => (all as readonly unknown[]).includes(choice[key])) ? { foes: foes as FoesName, choice: choice as unknown as Choice } : null;
}

const HOW: { readonly [I in ItemId]?: Omit<Placed, 'item'> } = { puffcap: { x: 3, y: 2, turn: 2 }, twin_cherry: { x: 3, y: 2, turn: 3 } };
/** Patches that lie between the main hand and the off-hand, because they need both. */
export const JOINING: readonly (ItemId | null)[] = ['bramble_thorn', 'quick_feather', 'twin_cherry', 'balm_leaf', 'buckle', 'queen_bee', 'firefly'];
/** Main hands that lie elsewhere above such a patch, because of their shape. */
const ABOVE: { readonly [I in ItemId]?: readonly [x: number, y: number, turn: number] } = { harvest_sickle: [1, 1, 1], acorn_maul: [1, 1, 0], bellringer: [1, 1, 0] };
/** The pendant and the patch work on the off-hand and on nothing else, so that you see what they do to it. */
export function boardFor({ offhand, weapon, pendant, patch }: Choice): Board {
  if (offhand && patch && JOINING.includes(patch) && !takesBoth(weapon)) {
    // The Twin Cherry is two squares long, so all above it is one higher.
    const up = patch === 'twin_cherry' ? 1 : 0, [x, y, turn] = ABOVE[weapon] ?? [0, 2, 1];
    return boardWith([[weapon, x, y - up, turn], [patch, 2, 3 - up, 1], [offhand, 2, 4, 2], ['leather_boots', 0, 5, 0], ...(pendant ? [[pendant, 3, 3, 1] as const] : [])]);
  }
  // A weapon for both hands lies where the off-hand would.
  const pieces: Placed[] = [takesBoth(weapon) ? { item: weapon, x: 3, y: 0, turn: 3 } : { item: weapon, x: 0, y: 0, turn: 0 }, { item: 'leather_boots', x: 5, y: 4, turn: 0 }];
  if (offhand && !takesBoth(weapon)) pieces.push({ item: offhand, x: 3, y: 1, turn: 0 });
  if (pendant) pieces.push({ item: pendant, x: 2, y: 1, turn: 0 });
  if (patch) pieces.push({ item: patch, ...(HOW[patch] ?? { x: 3, y: 2, turn: 3 }) });
  return { spaces: [[3, 2], [4, 2], [3, 3], [4, 3]], pieces };
}

/** Everything to choose from is in the bag before anybody looks, so that nothing is announced. */
export function prepareOffhands(adventure: Adventure, player: Player) {
  for (const recipe of WITH_NEEDLE) adventure.learn(recipe);
  const all: readonly (ItemId | null)[] = [...Object.values(CHOICES).flat(), 'needle', 'leather_boots'];
  adventure.give(player, Object.fromEntries(all.flatMap(item => (item ? [[item, 1]] : []))));
  adventure.remember(backAt('seamantis'), adventure.now + 1e10);
  // The shrines stand somewhere else in each new world, and one of them could be in the way.
  for (const shrine of adventure.thingsOf('shrine')) if (far(shrine, clearingOf(adventure.land.map)) < 14) adventure.remove(shrine);
}

const now = new WeakMap<Adventure, { again: () => void; boss: boolean; down: boolean; foes: (Imp | null)[] }>();
/** Puts everything on and starts the fight anew. */
export function tryOffhand(adventure: Adventure, player: Player, trial: Trial) {
  liftPockets(adventure, player, 4);
  lay(adventure, player, boardFor(trial.choice));
  meet(adventure, player, trial.foes, () => tryOffhand(adventure, player, trial));
}
/** Sends everyone else away. */
export function leaveInPeace(adventure: Adventure) {
  for (const foe of [...impsIn(adventure).values()]) removeImp(adventure, foe);
  endToad(adventure);
  now.delete(adventure);
}
/** Puts them in the clearing across from these enemies. again: what happens when they are knocked out. */
export function meet(adventure: Adventure, player: Player, foes: FoesName, again: () => void) {
  for (const foe of [...impsIn(adventure).values()]) removeImp(adventure, foe);
  endToad(adventure);
  const { x, z } = clearingOf(adventure.land.map);
  for (let dz = -8; dz <= 8; dz++) for (let dx = -8; dx <= 8; dx++) adventure.clearGround(x + dx, z + dz);
  adventure.moveTo(player, x + 2, z + 2);
  const { health, most } = healthOf(adventure, player);
  if (health < most) heal(adventure, player, player, most - health, 'lent', null);
  // Up the screen from you, in a loose bow.
  const kinds: readonly ImpKind[] = FOES[foes];
  const all = kinds.map((kind, i) => { const a = -2.356 + (i - (kinds.length - 1) / 2) * 0.42; return spawnFoe(adventure, kind, x + 2 + Math.sin(a) * (4.6 + (i % 2)), z + 2 + Math.cos(a) * (4.6 + (i % 2))); });
  // They go for you at once, and every other one for your friend if you brought one.
  const everyone = [player, ...[...adventure.players.values()].filter(p => p !== player)], grudges = grudgesOf(adventure);
  all.forEach((foe, i) => { const who = everyone[i % everyone.length]!; if (foe) { foe.hitBy.add(adventure.key(who)); foe.target = who.id; grudges.add(who, foe.id, 1); } });
  if (foes === 'wartlock') wakeToad(adventure, { x: x - 2, z: z - 2 }, true);
  now.set(adventure, { again, boss: foes === 'wartlock', down: false, foes: all });
}
/** One more enemy comes running from somewhere around them. */
export function another(adventure: Adventure, player: Player, kind: ImpKind) {
  const at = now.get(adventure), way = adventure.random() * Math.PI * 2, foe = at && spawnFoe(adventure, kind, player.x + Math.sin(way) * 6, player.z + Math.cos(way) * 6);
  if (!foe) return false;
  foe.hitBy.add(adventure.key(player)); foe.target = player.id; grudgesOf(adventure).add(player, foe.id, 1);
  at.foes.push(foe);
  return true;
}
/** How many of them still stand. */
export const standing = (adventure: Adventure): number => now.get(adventure)?.foes.filter(foe => foe && foe.state !== 'dead').length ?? 0;
/** Sends an enemy that stands around after someone. Enemies forget whoever can't be hurt, as for a moment after waking up, so that is also for afterwards. */
export function provoke(adventure: Adventure, player: Player, foe: Imp) {
  if (foe.state !== 'idle') return;
  if (foe.target === null) { if (!canFight(adventure, player)) return; foe.target = player.id; foe.hitBy.add(adventure.key(player)); grudgesOf(adventure).add(player, foe.id, 1); }
  foe.state = 'chase'; foe.since = foe.provoked = adventure.now;
}
/** Whoever is knocked out begins the same fight again. Call it once for each step. */
export function keepTryingOffhand(adventure: Adventure, player: Player) {
  const at = now.get(adventure);
  if (!at) return;
  // Nobody who lives around there joins in. The Wartlock calls its own.
  if (!at.boss) for (const foe of [...impsIn(adventure).values()]) if (!at.foes.includes(foe)) removeImp(adventure, foe);
  // Imps are peaceful until someone hits them, but not here.
  for (const foe of at.foes) if (foe) provoke(adventure, player, foe);
  if (isDown(adventure, player)) at.down = true; else if (at.down) at.again();
}
