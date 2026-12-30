// What the board makes of a dash, in worlds with gear: how soon it is ready again, and with an element the ring where it ends. All boots and all elements have that same ring. Without an element they only dash.
import { DASH } from '../config';
import type { Adventure } from '../adventure';
import { itemInfo, type Dashing, type ItemId } from '../items';
import { shortestOf } from '../patchwork';
import type { Player } from '../world';
import { borrow, showSweeps } from './buckle';
import { buildOf, used, type SlotBuild } from './build';
import { enemiesNear, harm, isDown } from './combat';
import { addAll } from './elements';
import { fedOf } from './fed';
import type { Feature } from './feature';
import { glowOf } from './glow';
import { balm } from './healing';
import { dealsAs } from './sources';

/** The ring around whoever dashed, if their boots have an element. It hits everyone in it once and puts the element on them. reach: in tiles, wider with the better boots. */
export const RING = { damage: 6, reach: 2 } as const;
const WIDER: { readonly [I in ItemId]?: number } = { clover_boots: 3 };
export const ringOf = (item: ItemId): number => WIDER[item] ?? RING.reach;

interface Run { x: number; z: number; seen: number; going: boolean }
interface Boots { runs: WeakMap<Player, Run>; told: WeakMap<Player, string> }
const all = new WeakMap<Adventure, Boots>();
const bootsIn = (adventure: Adventure): Boots => all.get(adventure) ?? all.set(adventure, { runs: new WeakMap(), told: new WeakMap() }).get(adventure)!;

/** What boots let someone do, with what the board adds. more: dashes in a row from food. */
function dashWith(piece: SlotBuild | null, more = 0): Dashing | null {
  const plain = piece && itemInfo(piece.item).dash;
  return plain ? { ...plain, charges: plain.charges + (piece.twice ? 1 : 0) + more, recharge: Math.round(Math.max(shortestOf(plain.recharge, 'boots'), plain.recharge / piece.quicker)) } : null;
}

/** A dash is over. from: where it began. */
function landed(adventure: Adventure, player: Player, from: { x: number; z: number }) {
  const piece = buildOf(adventure, player).slots.boots;
  if (!piece || isDown(adventure, player)) return;
  const { elements, stronger, bigger } = piece, dx = player.x - from.x, dz = player.z - from.z, far = Math.hypot(dx, dz), dir = far > 0.1 ? Math.atan2(dx, dz) : player.facing;
  if (elements.length) {
    const reach = ringOf(piece.item) * bigger, found = enemiesNear(adventure, player, reach), damage = Math.round(RING.damage * stronger * glowOf(adventure, player) * 10) / 10;
    // `heals` keeps it from sounding like a blow.
    showSweeps(adventure, { by: player.id, x: player.x, z: player.z, dir, reach, arc: Math.PI, heals: true, rings: true }, elements);
    dealsAs(elements[0]!, () => { for (const who of found) harm(adventure, player, who, damage, piece); });
    // A ring that meets nobody changes nothing. So a dash away from an enemy doesn't end a hunt with the Night Owl.
    if (found.length) addAll(adventure, player, elements, found, damage, piece.efficacy);
  }
  if (piece.mends) balm(adventure, player);
  // Stopped by a wall, it began where it ends.
  const left = far > 0.5 ? from : undefined;
  borrow(adventure, player, 'boots', player, dir, left);
  used(adventure, player, 'boots', left);
}

export const boots: Feature = {
  gear: true,
  joined(adventure, player) { bootsIn(adventure).told.delete(player); },
  step(adventure) {
    const mine = bootsIn(adventure);
    for (const player of adventure.players.values()) {
      const dash = dashWith(buildOf(adventure, player).slots.boots, fedOf(player).leaps), text = JSON.stringify(dash);
      if (JSON.stringify(player.boots) !== text) player.boots = dash;
      if (mine.told.get(player) !== text) { mine.told.set(player, text); adventure.news('dash', { boots: dash && { ...dash } }, player); }
      let run = mine.runs.get(player);
      if (!run) mine.runs.set(player, run = { x: player.x, z: player.z, seen: player.dashes, going: false });
      if (run.seen !== player.dashes) { run.seen = player.dashes; run.going = true; }
      if (run.going && (player.dash === 0 || player.dash >= DASH.steps.length)) { run.going = false; landed(adventure, player, { x: run.x, z: run.z }); }
      if (!run.going) { run.x = player.x; run.z = player.z; }
    }
  },
};
