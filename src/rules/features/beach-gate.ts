// The gate of driftwood in the cliff that shuts off Ondalo's beach (rules/trader-beach.ts). It is barred on the side of the beach, so the ride in the canoe is the first way in, and whoever is there opens it, for everyone and for good.
// Nobody can be shut out of a place where they have been: when someone gets off the beach in another way (the Homeward Button, a defeat), the gate opens too, as if Ondalo had done it.
import type { Adventure } from '../adventure';
import type { WorldMap } from '../map';
import { inWest } from '../moved';
import { BEACH_GATE, IN_THE_WAY, onTraderBeach } from '../trader-beach';
import type { Thing } from '../things';
import type { Player } from '../world';
import { isRiding } from './canoe';
import { isDown } from './combat';
import type { Feature } from './feature';

/** The gate stops people as a row of round posts, each a thing of its own. The one in the middle speaks for all. */
const POSTS = 7, APART = 0.6;
/** From how far away people can open it, in tiles, with some room for a message that comes late. */
const REACH = 5;
const beenNote = (adventure: Adventure, player: Player) => `beach-gate:been:${adventure.key(player)}`;
export const isMiddle = (post: { x: number; z: number }, map: WorldMap) => Math.abs(post.z - inWest(map, BEACH_GATE).z) < APART / 2;
const isOpen = (posts: readonly Thing[]) => posts.every(p => p.state.open === true);
/** For everyone and for good. */
export function openBeachGate(adventure: Adventure) { for (const post of adventure.thingsOf('beach_gate')) if (post.state.open !== true) adventure.change(post, { open: true }); }

export const beachGate: Feature = {
  gear: true,
  open(adventure) {
    if (!adventure.land.map.beachGate) return;
    for (const rock of IN_THE_WAY) adventure.fell(rock);
    if (adventure.thingsOf('beach_gate').length) return;
    // In a world that was here before the gate, it is open if anybody has been to the beach.
    const open = adventure.known.some(key => adventure.recall(`canoe:rode:${key}`) === true || ['go', 'seen'].includes(String(adventure.recall(`market:${key}`))));
    const gate = inWest(adventure.land.map, BEACH_GATE);
    for (let i = 0; i < POSTS; i++) adventure.add('beach_gate', gate.x, gate.z + (i - (POSTS - 1) / 2) * APART, { open });
  },
  step(adventure) {
    if (!adventure.land.map.beachGate) return;
    const posts = adventure.thingsOf('beach_gate');
    if (isOpen(posts)) return;
    for (const player of adventure.players.values()) {
      if (isRiding(adventure, player)) continue;
      const been = adventure.recall(beenNote(adventure, player)) === true;
      if (onTraderBeach(player.x, player.z, adventure.land.map)) { if (!been) adventure.remember(beenNote(adventure, player), true); } else if (been) { openBeachGate(adventure); return; }
    }
  },
  ask(adventure, player, { push }) {
    if (push !== true || !adventure.land.map.beachGate || isDown(adventure, player) || isRiding(adventure, player)) return;
    const gate = inWest(adventure.land.map, BEACH_GATE);
    if (Math.hypot(player.x - gate.x, player.z - gate.z) > REACH || isOpen(adventure.thingsOf('beach_gate'))) return;
    if (onTraderBeach(player.x, player.z, adventure.land.map)) openBeachGate(adventure); else adventure.say(player, 'It won’t move. Something bars it from the other side.');
  },
};
