// On trial with the pendants that have one strong ability (POWERS.swaps in rules/powers.ts): moves a saved world on to them. Whoever has one of today's pendants has the one that it became (SWAPS), in the same place, and knows how to make it.
// From people's bags when they join, and from chests and the ground when the world opens. While it is off, nothing here touches a save. A note keeps what was there before, so that it can be brought back.
import type { Adventure, Note } from '../adventure';
import { itemInfo, listItems, type ItemId, type Items } from '../items';
import { BOSS_BRINGS, isSwapped, POWERS, SWAPPED, SWAPS, type Swapped } from '../powers';
import { WAYS } from '../patch-ways';
import { hasWeaponMaps } from '../weapon-maps';
import type { Player } from '../world';
import type { Feature } from './feature';
import { earned } from './patch-picks';
import { everHad } from './patch-steps';
import { contents } from './storage';

const before = (whose: string) => `pendants:before:${whose}`;
/** Keeps the first state only: what comes later is already swapped. */
function keep(adventure: Adventure, whose: string, was: Note) { if (adventure.recall(before(whose)) === undefined) adventure.remember(before(whose), was); }
const oldIn = (items: Readonly<Items>): Items => Object.fromEntries(SWAPPED.flatMap(id => (items[id] ? [[id, items[id]]] : [])));
const newFor = (old: Items): Items => Object.fromEntries((listItems(old) as [Swapped, number][]).map(([id, count]) => [SWAPS[id], count]));
/** The same note with the new pendants in the place of the old ones, wherever they stand in it. */
const renamed = (note: Note): Note => JSON.parse(JSON.stringify(note), (_, value: unknown) => (typeof value === 'string' && isSwapped(value) ? SWAPS[value] : value)) as Note;
/** Where someone's pendant is written down: what they wear and wore, and their patchwork with each set of gear. */
const notesOf = (key: string) => [`gear:${key}`, `gear:last:${key}`, `patchwork:board:${key}`, `patchwork:layouts:${key}`];

/** Who has had what a boss brings in place of its pendant. */
const pickNote = (adventure: Adventure, player: Player, old: Swapped) => `pendants:pick:${old}:${adventure.key(player)}`;

function swap(adventure: Adventure, player: Player) {
  const key = adventure.key(player), old = oldIn(adventure.bag(player)), some = Object.keys(old).length > 0;
  // Before their pendants go: whoever had one has beaten its boss.
  for (const id of SWAPPED) if (everHad(adventure, player, id) && !adventure.recall(pickNote(adventure, player, id))) adventure.remember(pickNote(adventure, player, id), true);
  for (const id of SWAPPED) if (old[id] || adventure.knew(id) || adventure.knewOwn(player, id)) if (!adventure.hasLearned(player, SWAPS[id])) adventure.learnFor(player, SWAPS[id]);
  const notes = notesOf(key).flatMap(id => { const was = adventure.recall(id); return was !== undefined && SWAPPED.some(p => JSON.stringify(was).includes(`"${p}"`)) ? [[id, was] as const] : []; });
  if (!some && !notes.length) return;
  keep(adventure, key, { bag: old, notes: Object.fromEntries(notes) } as Note);
  for (const [id, was] of notes) adventure.remember(id, renamed(was));
  if (!some) return;
  const now = newFor(old);
  adventure.take(player, old); adventure.give(player, now);
  adventure.say(player, `Pendants are new! ${(listItems(old) as [Swapped, number][]).map(([id]) => `Your ${itemInfo(id).name} is a ${itemInfo(SWAPS[id]).name} now`).join('. ')}.`);
}

/** What a boss brings someone in place of today's pendant. pendant: this one. pick: a patch that they pick themselves, only the first time. */
export function bringsFor(adventure: Adventure, player: Player, old: Swapped): { pendant: ItemId | null; pick: boolean } {
  const bag = adventure.bag(player), pendant = isSwapped(old) ? SWAPS[old] : old;
  if (POWERS.swaps && BOSS_BRINGS.now === 'patch' && WAYS.has(adventure) && hasWeaponMaps(adventure.land.map)) return { pendant: null, pick: !adventure.recall(pickNote(adventure, player, old)) };
  return { pendant: bag[pendant] ? null : pendant, pick: false };
}
export const PICK_SAYS = 'You can also pick a patch. Open your Patchwork.';
/** They get that patch: right away if they have picked one already, and otherwise as soon as they do. */
export function letPick(adventure: Adventure, player: Player, old: Swapped) { adventure.remember(pickNote(adventure, player, old), true); earned(adventure, player); }

const looked = new WeakMap<Adventure, number>();
export const pendantSwap: Feature = {
  gear: true,
  open(adventure) {
    if (!POWERS.swaps) return;
    for (const chest of adventure.thingsOf('storage_chest')) {
      const inside = contents(chest), old = oldIn(inside);
      if (!Object.keys(old).length) continue;
      keep(adventure, `chest:${chest.id}`, old as Note);
      adventure.change(chest, { ...Object.fromEntries(Object.keys(old).map(id => [id, 0])), ...Object.fromEntries(listItems(newFor(old)).map(([item, count]) => [item, (inside[item] ?? 0) + count])) });
    }
    for (const pile of adventure.thingsOf('loot')) {
      const { item } = pile.state;
      if (typeof item !== 'string' || !isSwapped(item)) continue;
      keep(adventure, `loot:${pile.id}`, { item });
      adventure.change(pile, { item: SWAPS[item] });
    }
  },
  joined(adventure, player) { if (POWERS.swaps) swap(adventure, player); },
  // For whatever still hands one out later, such as a stage to begin at.
  step(adventure) {
    if (!POWERS.swaps || adventure.now - (looked.get(adventure) ?? 0) < 1000) return;
    looked.set(adventure, adventure.now);
    for (const player of adventure.players.values()) if (SWAPPED.some(id => adventure.bag(player)[id])) swap(adventure, player);
  },
};
