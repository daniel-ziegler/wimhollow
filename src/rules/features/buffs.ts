// Who has which buff from food, in worlds where the kitchen is on (rules/buffs.ts). They go on while somebody is away or knocked out, and are saved.
// buildOf() is changed for as long as a buff lasts, so everything about fighting knows of it without asking here.
import type { Adventure, Note } from '../adventure';
import { BUFF_KINDS, BUFFS, givesOf, KITCHEN, REGEN, TOP_UP_MS, worth, type BuffKind, type Gives, type Plate } from '../buffs';
import { isDishId, type DishId } from '../dishes';
import { ITEMS } from '../items';
import type { Player } from '../world';
import { heal, healthOf, isDown, KILLED } from './combat'; // before build.ts, because each of them needs the other
import { FOR_NOW, type SlotBuild } from './build';
import type { Feature } from './feature';
import { plateNow, platesOf, writePlates, type Plates } from './plates';
import { ate } from './healing';

interface Active { dish: DishId; power: number; lasts: number; ends: number }
type Mine = { [K in BuffKind]?: Active };
/** To one person: what they have. left and lasts are in milliseconds. plates: the dishes in their bag that aren't as usual. */
export type BuffsNews = { on: { [K in BuffKind]?: { dish: DishId; power: number; left: number; lasts: number } } } | { plates: Plates };

const all = new WeakMap<Adventure, Map<string, { on: Mine; next: number }>>();
const noteOf = (key: string) => `buffs:${key}`;
function mineOf(adventure: Adventure, player: Player) {
  const here = all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!, key = adventure.key(player);
  let mine = here.get(key);
  if (!mine) {
    const kept = (adventure.recall(noteOf(key)) ?? {}) as Mine;
    here.set(key, mine = { on: Object.fromEntries(BUFF_KINDS.flatMap(kind => { const one = kept[kind]; return one && isDishId(one.dish) && one.ends > adventure.now ? [[kind, one]] : []; })), next: 0 });
  }
  return mine;
}
const keep = (adventure: Adventure, player: Player) => {
  const { on } = mineOf(adventure, player);
  adventure.remember(noteOf(adventure.key(player)), on as unknown as Note);
  tell(adventure, player);
};
const tell = (adventure: Adventure, player: Player) => {
  const { on } = mineOf(adventure, player);
  adventure.news('buffs', { on: Object.fromEntries(Object.entries(on).map(([kind, { dish, power, lasts, ends }]) => [kind, { dish, power, lasts, left: ends - adventure.now }])) } as unknown as Note, player);
};
/** All that somebody's food gives them right now, or null. */
function sumFor(adventure: Adventure, player: Player): Gives | null {
  if (!KITCHEN.on) return null;
  const { on } = mineOf(adventure, player), some = Object.values(on).filter(one => one.ends > adventure.now);
  if (!some.length) return null;
  const sum: Gives = {};
  for (const { dish, power } of some) for (const [what, n] of Object.entries(givesOf(dish, power)) as [keyof Gives, number][]) sum[what] = (sum[what] ?? 0) + n;
  return sum;
}
FOR_NOW.push((adventure, player, build) => {
  const sum = sumFor(adventure, player);
  if (!sum) return build;
  const { damage = 0, haste = 0, dash = 0, health = 0, tough = 0, speed = 0 } = sum, { weapon, boots } = build.slots, more = (piece: SlotBuild, stronger: number, quicker: number): SlotBuild => ({ ...piece, stronger: piece.stronger * (1 + stronger), quicker: piece.quicker * (1 + quicker) });
  return {
    ...build, health: build.health + health, ...(tough && { tough }), ...(speed && { speed }),
    // A dash that is back a fifth sooner takes four fifths of its time.
    slots: { ...build.slots, ...(weapon && (damage || haste) && { weapon: more(weapon, damage, haste) }), ...(boots && dash && { boots: more(boots, 0, 1 / (1 - Math.min(0.6, dash)) - 1) }) },
  };
});
KILLED.push((adventure, player) => { const feast = sumFor(adventure, player)?.feast; if (feast && !isDown(adventure, player)) ate(adventure, player, heal(adventure, player, feast)); });

/** Why they can't eat this for its buff now, or null. */
export function refuses(adventure: Adventure, player: Player, dish: DishId): string | null {
  const buff = BUFFS[dish], had = buff && mineOf(adventure, player).on[buff.kind];
  if (!had || had.dish !== dish || had.ends - adventure.now < TOP_UP_MS || worth(plateNow(adventure, player, dish)) > worth({ power: had.power, lasts: had.ends - adventure.now }) * 1.05 && plateNow(adventure, player, dish).power > had.power) return null;
  return `You still have ${ITEMS[dish].name}. Eat it again when it runs low.`;
}
const put = (adventure: Adventure, player: Player, dish: DishId, plate: Plate) => {
  const { kind } = BUFFS[dish]!;
  mineOf(adventure, player).on[kind] = { dish, power: plate.power, lasts: plate.lasts, ends: adventure.now + plate.lasts };
  keep(adventure, player);
};
/** They have eaten it: takes its plate and gives the buff. Returns how it was cooked. */
export function serve(adventure: Adventure, player: Player, dish: DishId): Plate {
  const plates = platesOf(adventure, player), plate = plateNow(adventure, player, dish), left = plates[dish]?.slice(1, 1 + (adventure.bag(player)[dish] ?? 0)) ?? [];
  if (plates[dish]) writePlates(adventure, player, { ...plates, [dish]: left });
  if (!BUFFS[dish]) return plate;
  put(adventure, player, dish, plate);
  // Nobody loses what they ate themselves to a friend's dish.
  if (plate.shares) for (const friend of adventure.players.values()) if (friend !== player && !isDown(adventure, friend) && Math.hypot(friend.x - player.x, friend.z - player.z) <= plate.shares && !mineOf(adventure, friend).on[BUFFS[dish].kind]) put(adventure, friend, dish, plate);
  return plate;
}
/** For the test page. */
export function endBuffs(adventure: Adventure, player: Player) { mineOf(adventure, player).on = {}; keep(adventure, player); }

export const buffs: Feature = {
  gear: true,
  joined(adventure, player) { if (KITCHEN.on) { tell(adventure, player); adventure.news('buffs', { plates: platesOf(adventure, player) } as unknown as Note, player); } },
  step(adventure) {
    if (!KITCHEN.on) return;
    const { now } = adventure;
    for (const player of adventure.players.values()) {
      const mine = mineOf(adventure, player), over = BUFF_KINDS.filter(kind => mine.on[kind] && mine.on[kind].ends <= now);
      if (over.length) { for (const kind of over) delete mine.on[kind]; keep(adventure, player); }
      const regen = sumFor(adventure, player)?.regen;
      if (!regen) { mine.next = 0; continue; }
      if (!mine.next) mine.next = now + REGEN.every;
      if (now < mine.next) continue;
      mine.next = now + REGEN.every;
      const { health, most } = healthOf(adventure, player);
      if (health < most && !isDown(adventure, player)) heal(adventure, player, regen);
    }
  },
};
