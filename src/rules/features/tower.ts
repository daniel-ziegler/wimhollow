// Only on older land, which has the smaller market: on the larger one the city half rebuilds itself instead (features/mending.ts). To have the tower there again, change `hasTower`.
// The end of the alpha: whoever has beaten the Tollstorm carries its Storm Pearl to the old lantern tower in the ruined market and lights it. The light stays for everyone, and spirits of the old people come back to it.
// Nobody can get stuck here: the pearl isn't used up, and whoever has already made something of it can light the tower just as well.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { towerSpot } from '../market';
import { westBy } from '../moved';
import { far } from '../numbers';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';

/** ready: they can light it. lit: they have seen it shine, which is the end of the alpha. */
export type TowerStage = 'ready' | 'lit';
/** now: it has just come to that. */
export interface TowerNews { stage: TowerStage | null; now?: true }

/** What only the Tollstorm brings, and what is made of it. */
export const FROM_STORM: readonly ItemId[] = ['storm_pearl', 'bolt_patch', 'lightning_pendant'];
/** Whether they have ever had the power of the Tollstorm. It is saved, because its pearl also goes into things that say nothing about it, such as the Silver Hammer. */
export function hasStorm(adventure: Adventure, player: Player): boolean {
  const note = `storm:${adventure.key(player)}`, bag = adventure.bag(player);
  if (adventure.recall(note) === true) return true;
  // Being called back to the market counts too, for whoever used up the pearl before this was saved.
  const has = FROM_STORM.some(item => bag[item]) || towerStage(adventure, player) === 'ready' || adventure.recall(`mending:${adventure.key(player)}`) === 'ready';
  if (has) adventure.remember(note, true);
  return has;
}
/** In tiles: how near someone has to be to light it, with some room for a message that comes late, and to see it shine. */
const REACH = 4.5, SEES = 11;
const noteOf = (adventure: Adventure, player: Player) => `tower:${adventure.key(player)}`;
export const towerStage = (adventure: Adventure, player: Player): TowerStage | null => { const at = adventure.recall(noteOf(adventure, player)); return at === 'ready' || at === 'lit' ? at : null; };
function moves(adventure: Adventure, player: Player, stage: TowerStage) {
  adventure.remember(noteOf(adventure, player), stage);
  adventure.news('tower', { stage, now: true } satisfies TowerNews, player);
}

const hasTower = (adventure: Adventure) => adventure.land.map.market === true;

export const tower: Feature = {
  gear: true,
  open(adventure) {
    if (!hasTower(adventure)) { for (const old of [...adventure.thingsOf('lantern_tower')]) adventure.remove(old); return; }
    if (adventure.thingsOf('lantern_tower').length) return;
    const { x, z } = towerSpot(westBy(adventure.land.map));
    adventure.add('lantern_tower', x, z);
  },
  joined(adventure, player) { adventure.news('tower', { stage: hasTower(adventure) ? towerStage(adventure, player) : null } satisfies TowerNews, player); },
  step(adventure) {
    if (!hasTower(adventure)) return;
    for (const player of adventure.players.values()) {
      const stage = towerStage(adventure, player);
      if (stage === 'lit') continue;
      if (stage === null) { const bag = adventure.bag(player); if (FROM_STORM.some(item => bag[item])) moves(adventure, player, 'ready'); continue; }
      // Also whoever comes after a friend has lit it.
      const [lamp] = adventure.thingsOf('lantern_tower');
      if (lamp?.state.lit === true && far(lamp, player) < SEES && !isDown(adventure, player)) moves(adventure, player, 'lit');
    }
  },
  ask(adventure, player, { light }) {
    const [lamp] = adventure.thingsOf('lantern_tower');
    if (light === true && lamp && lamp.state.lit !== true && far(lamp, player) < REACH && towerStage(adventure, player) === 'ready' && !isDown(adventure, player)) {
      adventure.change(lamp, { lit: true });
      // Friends who came along see it too, also those who weren't at the Tollstorm.
      for (const p of adventure.players.values()) if (far(lamp, p) < SEES && towerStage(adventure, p) !== 'lit') moves(adventure, p, 'lit');
    }
  },
};
