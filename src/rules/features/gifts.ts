// Buffs that somebody gives to others for a short time: harder or faster blows, critical hits, less harm, health each second (../shared-gifts.ts). Radiance's light does (tricks.ts), and whatever else calls `giveTo`. Buffs from several people or places add up.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { type Gift, giftBeside, plus } from '../shared-gifts';
import type { Player } from '../world';
import { GUARDS } from './aid';
import { FOR_NOW, type Build } from './build';
import { isDown } from './combat';
import type { Feature } from './feature';
import { BRIGHTER } from './glow';
import { heal } from './healing';
import { boardOf } from './patchwork';

interface Given { by: Player; gift: Gift; until: number }
interface World { all: Map<Player, Map<string, Given>>; heals: number }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { all: new Map(), heals: 0 }).get(adventure)!;

/** of: what it comes from, such as 'light' or 'banner'. Giving it again only renews it, so a place on the ground can call this at every step with a short time. */
export function giveTo(adventure: Adventure, by: Player, to: Player, of: string, gift: Gift, ms: number) {
  const { all } = worldOf(adventure); (all.get(to) ?? all.set(to, new Map()).get(to)!).set(`${of} ${by.id}`, { by, gift, until: adventure.now + ms });
}
/** What the patches that touch these of somebody's pieces give, each so much of what it does. For a pendant: the id of the one that they wear. */
export const besideOf = (adventure: Adventure, player: Player, which: (item: ItemId) => boolean, part: number): Gift => { const { pieces } = boardOf(adventure, player); return giftBeside(pieces, pieces.filter(p => which(p.item)), part); };
/** All that somebody has right now, or null. */
export function giftNow(adventure: Adventure, player: Player): Gift | null {
  const all = worlds.get(adventure)?.all.get(player); let out: Gift | null = null;
  if (all) for (const { gift, until } of all.values()) if (until > adventure.now) out = out ? plus(out, gift) : gift;
  return out;
}
/** Everyone who has something. */
export const gifted = (adventure: Adventure) => [...worldOf(adventure).all.keys()].flatMap(p => { const gift = giftNow(adventure, p); return gift ? [{ who: p.id, gift }] : []; });
/** Takes back all that comes from there. */
export function takeBack(adventure: Adventure, of: string) { for (const all of worldOf(adventure).all.values()) for (const key of all.keys()) if (key.startsWith(`${of} `)) all.delete(key); }

const shone = new WeakMap<Build, Map<string, Build>>();
FOR_NOW.push((adventure, player, build) => {
  const { weapon } = build.slots, gift = weapon && giftNow(adventure, player); if (!weapon || !gift || !gift.quicker && !gift.crits) return build;
  const all = shone.get(build) ?? shone.set(build, new Map()).get(build)!, key = `${gift.quicker ?? 0} ${gift.crits ?? 0}`, old = all.get(key); if (old) return old;
  const next: Build = { ...build, slots: { ...build.slots, weapon: { ...weapon, quicker: weapon.quicker * (1 + (gift.quicker ?? 0)), crits: (weapon.crits ?? 0) + (gift.crits ?? 0) } } }; all.set(key, next); return next;
});
BRIGHTER.push((adventure, player) => giftNow(adventure, player)?.stronger ?? 0);
GUARDS.push((adventure, player) => giftNow(adventure, player)?.guards ?? 0);

export const gifts: Feature = {
  gear: true,
  left(adventure, player) { const { all } = worldOf(adventure); all.delete(player); for (const one of all.values()) for (const [key, g] of one) if (g.by === player) one.delete(key); },
  step(adventure) {
    const w = worldOf(adventure), { now } = adventure; if (!w.all.size) return;
    if (now >= w.heals) { w.heals = now + 1000; for (const [p, all] of w.all) { const much = giftNow(adventure, p)?.heals, by = [...all.values()].find(g => g.until > now && g.gift.heals)?.by; if (much && by && !isDown(adventure, p)) heal(adventure, by, p, much, 'balm', null); } }
    for (const [p, all] of w.all) { for (const [key, g] of all) if (g.until <= now) all.delete(key); if (!all.size) w.all.delete(p); }
  },
};
