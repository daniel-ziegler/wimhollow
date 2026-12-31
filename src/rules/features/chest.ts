// Chests that teach a recipe: the first one and the one in the Hollow, with its key.
// The last imp of the raid drops the key. Whoever takes it takes it for the whole group: everyone who plays has one,
// and people who come later get theirs when they arrive, until the chest is open.
import type { Adventure, Note } from '../adventure';
import { isRecipeId } from '../items';
import type { Thing } from '../things';
import type { Player } from '../world';
import { luckyFind } from './drops';
import type { Feature } from './feature';
import { DEFENDED } from './waves';

/** What the browser hears. `shut`: someone tried this chest, of any kind, and it doesn't open yet. `found`: these people now have a key. */
export type ChestNews = { shut: number } | { found: number[] };
const tell = (adventure: Adventure, news: ChestNews, to?: Player) => adventure.news('chest', news as Note, to);

/** For any chest that somebody tried and that doesn't open yet: everyone near sees it rattle. Say why too, unless it shows. */
export const staysShut = (adventure: Adventure, chest: Thing) => tell(adventure, { shut: chest.id });

/** The `lock` of a chest that needs the key. */
export const KEY_LOCK = 'key';
/** What became of the key: nothing yet, 'lying', 'found', or 'used' for good. */
const KEY = 'chest:key';

/** Opens it for good, whatever locked it, and teaches everyone its recipe. */
export function openChest(adventure: Adventure, chest: Thing) {
  const wasShut = !chest.state.open;
  if (wasShut) adventure.change(chest, { open: true, lock: '' });
  // The first chest also brings everyone a workbench, see crafting.ts. Its recipe comes first, and so does its card.
  if (chest.state.recipe === 'builders_wand') adventure.learn('workbench');
  // With gear, storage chests come with the first sword, see teaches.ts.
  if (chest.state.recipe === 'builders_wand' && !adventure.gear) adventure.learn('storage_chest');
  if (isRecipeId(chest.state.recipe)) adventure.learn(chest.state.recipe);
  // With gear, the puzzles have taught both recipes before. So the chest in the Hollow holds a lucky find for everyone, and the first one a golden acorn.
  if (adventure.gear && wasShut) for (const player of adventure.players.values()) {
    const item = (chest.state.recipe === 'thorn_sword' && luckyFind(adventure, player)) || 'golden_acorn';
    adventure.give(player, { [item]: 1 });
    adventure.news('bag', { got: item }, player);
  }
}

/** The same for one person who goes along the longer first trail by themselves. */
export function openOwn(adventure: Adventure, player: Player, chest: Thing) {
  if (isRecipeId(chest.state.recipe)) adventure.learnFor(player, chest.state.recipe);
  adventure.give(player, { golden_acorn: 1 });
  adventure.news('bag', { got: 'golden_acorn' }, player);
}

const hasKey = (adventure: Adventure, player: Player) => (adventure.bag(player).chest_key ?? 0) > 0;
const putAway = (adventure: Adventure, player: Player) => { adventure.take(player, { chest_key: adventure.bag(player).chest_key ?? 0 }); };
/** Gives a key to those of them who have none. */
function share(adventure: Adventure, players: Player[]) {
  const without = players.filter(p => !hasKey(adventure, p));
  for (const player of without) adventure.give(player, { chest_key: 1 });
  return without;
}

function dropKey(adventure: Adventure, at: { x: number; z: number }) {
  const { x, z } = adventure.land.nearestFree(at.x, at.z);
  adventure.clearGround(x, z);
  adventure.add('pickup', x, z, { item: 'chest_key' });
  adventure.remember(KEY, 'lying');
}
/** gathering.ts calls this when someone took the key that lay there. Everyone else gets one too. */
export function keyTaken(adventure: Adventure, player: Player) {
  if (adventure.recall(KEY) !== 'used') adventure.remember(KEY, 'found');
  const others = share(adventure, [...adventure.players.values()].filter(p => p !== player));
  tell(adventure, { found: [player, ...others].map(p => p.id) });
}
/** Where the last imp fell, once the base was defended. */
const fell = (adventure: Adventure) => adventure.recall(DEFENDED) as { x: number; z: number } | null | undefined;

export const chest: Feature = {
  open(adventure) {
    const at = adventure.land.map.keyChest;
    if (at && !adventure.thingsOf('chest').some(c => c.state.recipe === 'thorn_sword')) {
      // Something may have been built there before this land had a chest.
      const { x, z } = adventure.land.nearestFree(at.x, at.z);
      adventure.clearGround(x, z);
      adventure.add('chest', x, z, { lock: KEY_LOCK, recipe: 'thorn_sword' });
    }
    // Another feature may have cleared away what lay on its ground.
    const spot = fell(adventure);
    if (spot && adventure.recall(KEY) === 'lying' && !adventure.thingsOf('pickup').some(t => t.state.item === 'chest_key')) dropKey(adventure, spot);
  },
  step(adventure) {
    const spot = fell(adventure);
    if (spot && !adventure.recall(KEY)) dropKey(adventure, spot);
  },
  joined(adventure, player) {
    const key = adventure.recall(KEY);
    if (key === 'found' && share(adventure, [player]).length) tell(adventure, { found: [player.id] }, player);
    if (key === 'used' && hasKey(adventure, player)) putAway(adventure, player);
  },
  use: {
    chest(adventure, player, thing) {
      const needsKey = thing.state.lock === KEY_LOCK;
      if (needsKey && !hasKey(adventure, player)) { staysShut(adventure, thing); return; }
      openChest(adventure, thing);
      if (!needsKey) return;
      adventure.remember(KEY, 'used');
      for (const lying of adventure.thingsOf('pickup')) if (lying.state.item === 'chest_key') adventure.remove(lying);
      for (const p of adventure.players.values()) if (hasKey(adventure, p)) putAway(adventure, p);
    },
  },
};
