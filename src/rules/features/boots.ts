// What the board makes of a dash, in worlds with gear: how soon it is ready again, and with an element the ring where it ends. All boots and all elements have that same ring. Without an element they only dash.
import { DASH, RUN, STEP_MS } from '../config';
import { round } from '../numbers';
import type { Adventure } from '../adventure';
import { itemInfo, type Dashing, type ItemId } from '../items';
import { shortestOf } from '../patchwork';
import { dashesWith, flitting } from '../spirit';
import type { Player } from '../world';
import { borrow, showSweeps } from './buckle';
import { buildOf, used, type SlotBuild } from './build';
import { enemiesNear, harm, isDown } from './combat';
import { addAll } from './elements';
import { fedOf } from './fed';
import type { Feature } from './feature';
import { glowOf } from './glow';
import { balm } from './healing';
import { flits, LET_GO } from './release';
import { dealsAs } from './sources';

/** The ring around whoever dashed, if their boots have an element. It hits everyone in it once and puts the element on them. reach: in tiles, wider with the better boots. */
export const RING = { damage: 6, reach: 2 } as const;
const WIDER: { readonly [I in ItemId]?: number } = { clover_boots: 3, ember_clogs: 3 };
export const ringOf = (item: ItemId): number => WIDER[item] ?? RING.reach;

/** What a dash sets off goes off with its step number `steps - ahead`, at the place where the dash will end, so that the news is there when whoever dashed arrives (client/at-tip.ts). Each step is 50 ms. A world in the page itself needs less. */
export const TIP = { ahead: 2 };

/** runs: how many runs in place of a dash they had made, and until when the last one goes, or 0. */
interface Run { x: number; z: number; seen: number; going: boolean; runs: number; until: number }
interface Boots { runs: WeakMap<Player, Run>; told: WeakMap<Player, string> }
const all = new WeakMap<Adventure, Boots>();
const bootsIn = (adventure: Adventure): Boots => all.get(adventure) ?? all.set(adventure, { runs: new WeakMap(), told: new WeakMap() }).get(adventure)!;

/** What boots let someone do, with what the board adds. more: dashes in a row from food. */
function dashWith(piece: SlotBuild | null, more = 0): Dashing | null {
  const plain = piece && itemInfo(piece.item).dash;
  return plain ? { ...plain, charges: plain.charges + (piece.twice ? 1 : 0) + more, recharge: Math.round(Math.max(shortestOf(plain.recharge, 'boots'), plain.recharge / piece.quicker)), ...(piece.simmers && { runs: piece.simmers }) } : null;
}

/** The same, and with a Flit while one goes on. The browser is told only of the first and adds its Flit by itself, at once. */
const nowWith = (adventure: Adventure, player: Player, dash: Dashing | null) => (dash && flits(adventure, player) ? flitting(dash, dashesWith(buildOf(adventure, player).slots.pendant?.drums)) : dash);
// The dashes that a Flit adds are ready from the press on, because the first may begin in the very next step.
LET_GO.push((adventure, player, kind) => {
  const { boots: had } = player, dash = nowWith(adventure, player, dashWith(buildOf(adventure, player).slots.boots, fedOf(player).leaps));
  if (kind !== 'white' || !had || !dash) return;
  player.charge = Math.min(dash.charges, Math.min(had.charges, player.charge) + dashesWith(buildOf(adventure, player).slots.pendant?.drums)); player.boots = dash;
});

/** A dash is about to end. All that it sets off goes by where that will be, and the steps to there are still taken after it. */
function atTip(adventure: Adventure, player: Player, from: { x: number; z: number }) {
  const was = { x: player.x, z: player.z }, { x, z } = adventure.dashEnds(player);
  adventure.news('dash', { tip: player.id });
  player.x = x; player.z = z;
  try { landed(adventure, player, from); } finally {
    // Unless it put them somewhere else.
    if (player.x === x && player.z === z) Object.assign(player, was);
    adventure.news('dash', { tipped: player.id });
  }
}

/** A dash is over, or a run in its place. from: where it began. */
function landed(adventure: Adventure, player: Player, from: { x: number; z: number }) {
  const piece = buildOf(adventure, player).slots.boots;
  if (!piece || isDown(adventure, player)) return;
  const { elements, stronger, bigger } = piece, dx = player.x - from.x, dz = player.z - from.z, far = Math.hypot(dx, dz), dir = far > 0.1 ? Math.atan2(dx, dz) : player.facing;
  if (elements.length) {
    const reach = ringOf(piece.item) * bigger, found = enemiesNear(adventure, player, reach), damage = Math.round(RING.damage * stronger * glowOf(adventure, player) * 10) / 10;
    // `heals` keeps it from sounding like a blow.
    showSweeps(adventure, { by: player.id, x: player.x, z: player.z, dir, reach, arc: Math.PI, heals: true, rings: true }, elements);
    // The ring itself is a blow of the boots, and is shown as one. What the element does after it, such as a burn, has the element's own number.
    const imps = found.flatMap(who => ('kind' in who ? [who.id] : []));
    if (imps.length) adventure.news('combat', { kicked: imps, by: player.id, x: round(player.x), z: round(player.z), reach: round(reach), element: elements[0]! });
    dealsAs('swing', () => { for (const who of found) harm(adventure, player, who, damage, piece); });
    // A ring that meets nobody changes nothing. So a dash away from an enemy doesn't end a hunt with the Night Owl.
    if (found.length) addAll(adventure, player, elements, found, damage, piece.efficacy, piece.might);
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
  left(adventure, player) { adventure.land.runs.delete(player); },
  step(adventure) {
    const mine = bootsIn(adventure);
    for (const player of adventure.players.values()) {
      const dash = dashWith(buildOf(adventure, player).slots.boots, fedOf(player).leaps), text = JSON.stringify(dash), now = nowWith(adventure, player, dash);
      if (JSON.stringify(player.boots) !== JSON.stringify(now)) player.boots = now;
      if (dash?.runs) adventure.land.runs.set(player, dash.runs); else adventure.land.runs.delete(player);
      if (mine.told.get(player) !== text) { mine.told.set(player, text); adventure.news('dash', { boots: dash && { ...dash } }, player); }
      let run = mine.runs.get(player);
      if (!run) mine.runs.set(player, run = { x: player.x, z: player.z, seen: player.dashes, going: false, runs: player.run.count, until: 0 });
      if (run.seen !== player.dashes) { run.seen = player.dashes; run.going = true; }
      if (run.going && (player.dash === 0 || player.dash >= DASH.steps.length - TIP.ahead)) { run.going = false; atTip(adventure, player, { x: run.x, z: run.z }); }
      const again = run.runs !== player.run.count;
      if (run.until && (again || adventure.now >= run.until)) { run.until = 0; landed(adventure, player, { x: run.x, z: run.z }); }
      if (again) { run.runs = player.run.count; run.until = adventure.now + RUN.steps * STEP_MS; run.x = player.x; run.z = player.z; }
      if (!run.going && !run.until) { run.x = player.x; run.z = player.z; }
    }
  },
};
