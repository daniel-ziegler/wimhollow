// The end of the alpha on land with the larger market: the power of the Tollstorm draws Wim back to the ruined market, and beside the moon gate in its middle half of the city rebuilds itself.
// It happens once in a world, for everyone who is there. Whoever comes later finds the city that way, and Wim says the same about it. Older land keeps the lantern tower instead (features/tower.ts).
import type { Adventure } from '../adventure';
import { PLAYER_RADIUS } from '../config';
import { fromMarket } from '../market';
import { inWest } from '../moved';
import { far } from '../numbers';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { marketStage, sawMemory } from './market';
import { hasStorm, towerStage } from './tower';

/** ready: Wim wants to go back there with them. done: they have seen the city half rebuilt, which is the end of the alpha. */
export type MendStage = 'ready' | 'done';
/** now: it has just come to that. since: the city is rebuilding, for so many milliseconds already, and they see it. */
export interface MendNews { stage: MendStage | null; now?: true; since?: number }

/** Beside the moon gate, where it begins by itself, and how near someone has to come. */
/** Both are for the older land. Newer land has them further west (`inWest`). */
export const GATE = fromMarket(0, 0.1), BEFORE_GATE = fromMarket(0, 4.4);
const NEAR = 3.4;
/** From so far everyone sees it, and so near whoever comes later does, in tiles. */
const SEES = 48, LATER = 14;
/** Milliseconds: until Wim lets go of the power, until the last stone lies, and until all of it is over. The walls are solid from then on. */
export const MENDS = { wakes: 7400, builds: 19_200, fades: 3600 } as const;
export const MENDED = MENDS.wakes + MENDS.builds + MENDS.fades;

const noteOf = (adventure: Adventure, player: Player) => `mending:${adventure.key(player)}`;
export const mendStage = (adventure: Adventure, player: Player): MendStage | null => { const at = adventure.recall(noteOf(adventure, player)); return at === 'ready' || at === 'done' ? at : null; };
const moves = (adventure: Adventure, player: Player, stage: MendStage) => adventure.remember(noteOf(adventure, player), stage);
/** For pages that begin after the end of the story: they have seen the city rebuild. */
export const hasMended = (adventure: Adventure, player: Player) => moves(adventure, player, 'done');
/** They have seen the city rebuild, but not yet the last screen. So whoever reloads or loses the connection in between still gets Wim's last words and that screen. */
const lastOf = (adventure: Adventure, player: Player) => `mending:last:${adventure.key(player)}`;
const ends = (adventure: Adventure, player: Player) => { moves(adventure, player, 'done'); adventure.remember(lastOf(adventure, player), 'waits'); };
const isHere = (adventure: Adventure) => adventure.land.map.market === 'large';

/** Whoever only helped friends with the Tollstorm gets to know the market by their own way first. Nobody can go back to where they have never been, and the memory there comes before the end. */
const knowsMarket = (adventure: Adventure, player: Player) => marketStage(adventure, player) === 'seen' && (sawMemory(adventure, player) || !adventure.land.inMarket(player.x, player.z));

/** The new walls stand, so nobody and nothing may be inside one. */
function makeRoom(adventure: Adventure) {
  const { land } = adventure, inside = (at: { x: number; z: number }) => land.inMarket(at.x, at.z) && !land.hasRoom(at.x, at.z, PLAYER_RADIUS);
  for (const player of adventure.players.values()) if (inside(player)) { const { x, z } = land.nearestFree(player.x, player.z); adventure.moveTo(player, x, z); }
  for (const thing of [...adventure.things.values()]) {
    if (!/^(wild_|ore_rock|rare_tree|pickup|loot)/.test(thing.kind) || !inside(thing)) continue;
    adventure.remove(thing);
    if (thing.kind === 'loot') { const { x, z } = land.nearestFree(thing.x, thing.z); adventure.add('loot', x, z, thing.state); }
  }
}


export const mending: Feature = {
  gear: true,
  joined(adventure, player) {
    const [city] = adventure.thingsOf('old_city'), runs = city && city.state.done !== true && far(player, inWest(adventure.land.map, GATE)) < SEES;
    adventure.news('mending', { stage: isHere(adventure) ? mendStage(adventure, player) : null, ...(isHere(adventure) && adventure.recall(lastOf(adventure, player)) === 'waits' && { now: true as const }), ...(runs && { since: Math.max(0, adventure.now - Number(city.state.began)) }) } satisfies MendNews, player);
  },
  ask(adventure, player, { last }) {
    if (last === true && adventure.recall(lastOf(adventure, player)) === 'waits') adventure.remember(lastOf(adventure, player), 'seen');
  },
  step(adventure) {
    if (!isHere(adventure)) return;
    const [city] = adventure.thingsOf('old_city'), players = [...adventure.players.values()], gate = inWest(adventure.land.map, GATE);
    if (city && city.state.done !== true && adventure.now - Number(city.state.began) >= MENDED) {
      adventure.change(city, { done: true });
      makeRoom(adventure);
      // Friends who came along have seen it too, also those who weren't at the Tollstorm.
      for (const p of players) if (far(p, gate) < SEES && mendStage(adventure, p) !== 'done') { ends(adventure, p); adventure.news('mending', { stage: 'done' } satisfies MendNews, p); }
      return;
    }
    for (const player of players) {
      const stage = mendStage(adventure, player);
      if (stage === null) {
        // Whoever was at the lantern tower before this came sees it as well.
        if (hasStorm(adventure, player) ? knowsMarket(adventure, player) : towerStage(adventure, player) !== null) { moves(adventure, player, 'ready'); adventure.news('mending', { stage: 'ready', now: true } satisfies MendNews, player); }
      } else if (stage === 'ready' && !isDown(adventure, player)) {
        if (city?.state.done === true) { if (far(player, inWest(adventure.land.map, GATE)) < LATER) { ends(adventure, player); adventure.news('mending', { stage: 'done', now: true } satisfies MendNews, player); } } else if (!city && far(player, inWest(adventure.land.map, BEFORE_GATE)) < NEAR) {
          adventure.add('old_city', gate.x, gate.z, { began: adventure.now });
          for (const p of players) if (far(p, gate) < SEES) adventure.news('mending', { stage: mendStage(adventure, p), since: 0 } satisfies MendNews, p);
          return;
        }
      }
    }
  },
};
