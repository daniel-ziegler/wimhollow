// The small trick that a spice adds to a dish, for as long as the dish works. Which one does what, and all numbers, are in rules/spices.ts. What only needs one line stands where it belongs: Juicy and Rich in food.ts, Airy in land.ts, Springy in combat.ts.
// None of it counts as a blow, so no trick sets off itself or another one.
import type { Adventure, Note } from '../adventure';
import { isItemId } from '../items';
import { far, round } from '../numbers';
import { SPICE } from '../spices';
import type { Thing } from '../things';
import type { Player } from '../world';
import { roomOf } from './bag';
import { showSweep } from './buckle';
import { enemiesNear, harm, heal, HURT, impsIn, isDown, KILLED, STRUCK, stun, WARDS, type Foe } from './combat';
import { DROPS } from './drops';
import type { Feature } from './feature';
import { hasSpice, setRest } from './fed';
import { BACK_AFTER_MS, gathering } from './gathering';
import { ate } from './healing';
import { SMALL, type Imp } from './imps';
import { tierOf } from './kinds/ranks';
import { refill } from './spirit';
import { storage } from './storage';

/** smoke: a dash began here. slid: a blow slid past them. */
export type SpiceNews = { smoke: readonly [x: number, z: number] } | { slid: number };
const tell = (adventure: Adventure, news: SpiceNews) => { adventure.news('spices', news as unknown as Note); };

/** hits and beaten: how many so far, for what comes every so often. met: whom they hit already. still: where they stand, and since when. */
interface Mine { hits: number; beaten: number; met: WeakSet<Imp | Foe>; dashes: number; still: { x: number; z: number; since: number } }
const all = new WeakMap<Player, Mine>();
const mineOf = (player: Player, now: number): Mine => all.get(player) ?? all.set(player, { hits: 0, beaten: 0, met: new WeakSet(), dashes: player.dashes, still: { x: player.x, z: player.z, since: now } }).get(player)!;
const isSmall = (who: Imp | Foe): who is Imp => 'kind' in who && SMALL.has(who.kind) && tierOf(who.rank) !== 'elite';

STRUCK.push((adventure, { player, who, damage }) => {
  const mine = mineOf(player, adventure.now), first = !mine.met.has(who);
  // Also without the spice, so that the first hit after eating isn't one on an enemy that they fought all along.
  mine.met.add(who); mine.hits++;
  if (first && hasSpice(player, 'elderberry')) harm(adventure, player, who, round(damage * SPICE.tangy));
  const { sparkly, peppery } = SPICE, ring = { by: player.id, x: who.x, z: who.z, dir: player.facing, arc: Math.PI, heals: false };
  if (hasSpice(player, 'glowcap') && mine.hits % sparkly.hits === 0) {
    showSweep(adventure, { ...ring, reach: sparkly.reach, element: 'radiance' });
    for (const near of enemiesNear(adventure, who, sparkly.reach)) if (isSmall(near)) stun(adventure, near, sparkly.dazes);
  }
  if (hasSpice(player, 'heartbeet') && mine.hits % peppery.hits === 0) {
    showSweep(adventure, { ...ring, reach: peppery.reach, element: 'fire' });
    for (const near of enemiesNear(adventure, who, peppery.reach)) harm(adventure, player, near, peppery.damage);
  }
});
KILLED.push((adventure, player, imp) => {
  const mine = mineOf(player, adventure.now);
  mine.beaten++;
  if (hasSpice(player, 'starberry')) ate(adventure, player, heal(adventure, player, SPICE.sweet));
  if (hasSpice(player, 'bilberry')) refill(adventure, player, SPICE.fizzy);
  if (hasSpice(player, 'moonmorel') && mine.beaten % SPICE.earthy === 0) {
    const item = DROPS[imp.kind] ?? 'thistle_tuft';
    adventure.give(player, { [item]: 1 });
    adventure.news('combat', { tuft: player.id, x: round(imp.x), z: round(imp.z), item });
  }
});
WARDS.push((adventure, player) => {
  if (!hasSpice(player, 'button_squash') || adventure.random() >= SPICE.buttery) return false;
  tell(adventure, { slid: player.id });
  return true;
});
HURT.push((adventure, player, foe) => {
  const imp = foe !== undefined && hasSpice(player, 'edelweiss') ? impsIn(adventure).get(foe) : undefined;
  if (imp) imp.numb = adventure.now + SPICE.minty.lasts;
});

/** Small enemies who go for them lose sight of them where they dash. */
function smoke(adventure: Adventure, player: Player) {
  tell(adventure, { smoke: [round(player.x), round(player.z)] });
  for (const imp of enemiesNear(adventure, player, SPICE.smoky.reach)) if (isSmall(imp)) {
    imp.lost = { id: player.id, until: adventure.now + SPICE.smoky.lasts };
    if (imp.target === player.id) imp.target = null;
  }
}
/** Whether nothing stands between someone and a spot, so that nothing comes over a hedge or through a wall. */
function isOpen({ land }: Adventure, from: { x: number; z: number }, to: { x: number; z: number }): boolean {
  const steps = Math.ceil(far(from, to) / 0.3);
  for (let i = 1; i < steps; i++) if (!land.isFree(from.x + (to.x - from.x) * i / steps, from.z + (to.z - from.z) * i / steps, 0.05)) return false;
  return true;
}
/** Only what lies there again after a while, or what an enemy dropped. */
const comes = ({ kind, state: { item, gone, placed } }: Thing) => isItemId(item) && !placed && (kind === 'loot' || (kind === 'pickup' && !gone && BACK_AFTER_MS[item] !== undefined));

/** How often it looks for things on the ground. */
const LOOKS = 250;
const looked = new WeakMap<Adventure, number>();
export const spices: Feature = {
  gear: true,
  left(_, player) { all.delete(player); setRest(player, 1); },
  step(adventure) {
    const { now } = adventure, looks = now - (looked.get(adventure) ?? 0) >= LOOKS;
    if (looks) looked.set(adventure, now);
    for (const player of adventure.players.values()) {
      const mine = mineOf(player, now), { still } = mine;
      if (player.dashes !== mine.dashes) { mine.dashes = player.dashes; if (hasSpice(player, 'lantern_gourd')) smoke(adventure, player); }
      if (far(still, player) > 0.05) mine.still = { x: player.x, z: player.z, since: now };
      setRest(player, hasSpice(player, 'buckwheat') && now - mine.still.since >= SPICE.toasty.after ? SPICE.toasty.faster : 1);
      if (!looks || !hasSpice(player, 'unicorn_carrot') || isDown(adventure, player)) continue;
      for (const thing of [...adventure.thingsOf('pickup'), ...adventure.thingsOf('loot')]) {
        if (far(thing, player) > SPICE.crisp || !comes(thing) || !isItemId(thing.state.item) || roomOf(adventure, player, thing.state.item) <= 0 || !isOpen(adventure, player, thing)) continue;
        (thing.kind === 'pickup' ? gathering.use!.pickup! : storage.use!.loot!)(adventure, player, thing);
        break;
      }
    }
  },
};
