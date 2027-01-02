// How strong whole Patchworks are, by the real rules. A computer player hits enemies that stand still, uses the right click once the last blow of a combo has landed and it is ready,
// and dashes every few seconds. It says how much damage a board does to one enemy and to five, how much it heals, and how much its owner can take.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { DASH, STEP_MS } from '../../src/rules/config';
import { rightOf } from '../../src/rules/clicks';
import { FEATURES } from '../../src/rules/features';
import { boardWith, buildFrom, type Row } from '../../src/rules/features/build';
import { calmDown } from '../../src/rules/features/between';
import { healthOf, hurtPlayer, impsIn, SHELTER, spawnFoe, WEAPONS, weaponOf } from '../../src/rules/features/combat';
import { fullHealth, kindOf } from '../../src/rules/features/kinds';
import { rankOf } from '../../src/rules/features/kinds/ranks';
import type { Imp } from '../../src/rules/features/imps';
import { lay, liftPockets } from '../../src/rules/features/patchwork';
import { givenBy, lessBy } from '../../src/rules/features/shield';
import { isOnTrial, type ItemId } from '../../src/rules/items';
import { LANDS } from '../../src/rules/lands';
import { FIELD, isPatch, PIECES, wornOn, type Board } from '../../src/rules/patchwork';
import { SPIRIT } from '../../src/rules/spirit';
import { World } from '../../src/rules/world';

SPIRIT.on = true;
const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
export const random = (seed: number) => { let n = (seed * 48271 + 11) % 2147483647; return () => (n = (n * 48271) % 2147483647) / 2147483647; };
const skip = () => {};

/** Every trial begins in a world of its own, so nothing is left over from the one before. seconds: how long they fight. still: they never dash. */
export interface Measured { damage: number; heals: number; triggers: Map<string, number>; rights: number; beaten: number }
const RANK = rankOf('champion');
const AT: readonly (readonly [number, number])[] = [[0, 1.15], [-1.0, 1.25], [1.0, 1.25], [-0.5, 2.1], [0.5, 2.1]];
export function measure(rows: readonly Row[], { foes = 1, seconds = 40, seed = 1, dashes = 4000, /** They press Shift whenever it is ready. */ shifts = false } = {}): Measured {
  let now = 1e12, ready = 0, shift = 0;
  const triggers = new Map<string, number>(), world = new World(OPEN as never), adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: random(seed), cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    tell(message) {
      if (message.t !== 'news') return;
      // Patches make a right click ready sooner, so go by what the game says.
      if (message.feature === 'abilities') { const { slot, ready: left } = message.news as { slot?: string; ready?: number }; if (slot === 'offhand') ready = now + (left ?? 0); else if (slot === 'pendant') shift = now + (left ?? 0); return; }
      if (message.feature !== 'between') return;
      const n = message.news as { chain?: { item: string }; moment?: { item: string } }, item = n.chain?.item ?? n.moment?.item;
      if (item) triggers.set(item, (triggers.get(item) ?? 0) + 1);
    },
  }, true, true);
  const { spawn } = OPEN, you = world.join('Ada', 0 as never, { ...spawn, facing: 0 });
  adventure.joined(you);
  const count: Partial<Record<ItemId, number>> = { needle: 1 };
  for (const [item] of rows) count[item] = (count[item] ?? 0) + 1;
  adventure.give(you, count); liftPockets(adventure, you, 40); lay(adventure, you, boardWith(rows)); calmDown(you);
  adventure.moveTo(you, spawn.x, spawn.z);
  const spots = AT.slice(0, foes), all: (Imp | null)[] = spots.map(() => null), full = fullHealth(kindOf({ kind: 'imp', rank: RANK } as Imp), { form: 0 } as Imp, true), had = spots.map(() => 0);
  const hero = healthOf(adventure, you) as { health: number; most: number; move: number; finale: number; blow: unknown }, worn = wornOn(boardWith(rows)), right = rightOf(worn.weapon), last = WEAPONS[weaponOf(worn)].moves.length - 1, finales = buildFrom(boardWith(rows), worn).slots.weapon?.finales ?? 0;
  let damage = 0, heals = 0, beaten = 0, rights = 0, seq = 0, dash = 0, next = now + 1500, hurts = now + 2000, side = 1, low = hero.most * 0.6;
  // A second and a half to land in the world.
  const begins = now + 1000, ends = begins + seconds * 1000;
  while (now < ends) {
    now += STEP_MS;
    spots.forEach(([dx, dz], i) => {
      let foe = all[i]!;
      if (foe) { damage += Math.max(0, had[i]! - foe.hp); if (foe.hp <= 0 || !impsIn(adventure).has(foe.id)) { beaten++; foe = null as never; } }
      if (!foe) { foe = spawnFoe(adventure, 'imp', spawn.x + dx, spawn.z + dz, null, RANK)!; foe.rests = true; foe.hp = full; if (foe.state === 'sprout') foe.state = 'idle'; all[i] = foe; }
      foe.x = foe.home.x = spawn.x + dx; foe.z = foe.home.z = spawn.z + dz; foe.vx = foe.vz = 0; foe.target = null; had[i] = foe.hp;
    });
    if (hero.health > low) heals += hero.health - low;
    hero.health = low;
    if (now < begins) { world.step(STEP_MS); adventure.step(); continue; }
    if (now >= hurts) { hurts = now + 2500; hurtPlayer(adventure, you, 8, 0, 0); hero.health = low; }
    if (dash) { dash = dash < DASH.steps.length ? dash + 1 : 0; if (dash) world.receive(you, ++seq, [{ dx: side, dz: 0, dash }], 0); else if (!dash) { side = -side; } }
    else {
      if (you.x !== spawn.x || you.z !== spawn.z) adventure.moveTo(you, spawn.x, spawn.z);
      world.look(you, 0);
      if (dashes && now >= next && you.charge >= 1) { dash = 1; next = now + dashes; world.receive(you, ++seq, [{ dx: side, dz: 0, dash }], 0); }
      else {
        if (right && now >= ready && !hero.blow && (last < 1 || hero.move === last && hero.finale >= finales || hero.move < 0 || hero.move > last)) { FEATURES.abilities.ask!(adventure, you, { press: 'offhand', dir: 0, x: you.x, z: you.z + 1.2 }); if (now >= ready) ready = now + 200; if (ready > now + 200 || !right.wait) rights++; }
        if (shifts && now >= shift && now > begins + 3000) { FEATURES.abilities.ask!(adventure, you, { press: 'pendant', dir: 0 }); if (now >= shift) shift = now + 200; }
        FEATURES.combat.ask!(adventure, you, { punch: 0, seen: now });
      }
    }
    world.step(STEP_MS); adventure.step();
  }
  return { damage: damage / seconds, heals: heals / seconds, triggers, rights, beaten };
}
/** How much someone can take: health, and what a Bluebell and a shield's armor keep off. */
export function toughness(rows: readonly Row[]): number { const board = boardWith(rows), worn = wornOn(board), { health, guards } = buildFrom(board, worn), gives = givenBy(worn); return (100 + health + gives.health) / (1 - Math.min(SHELTER.most, guards)) / (1 - lessBy(gives.armor)); }
export const PATCH_IDS = (Object.keys(PIECES) as ItemId[]).filter(id => isPatch(id) && !isOnTrial(id));
export { FIELD, type Board };
