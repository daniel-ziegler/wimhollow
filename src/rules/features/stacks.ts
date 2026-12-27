// Elements from patches: every hit puts stacks of its elements on the enemy, and enough of them cash out. What each element does is in ../elementals.ts, and nothing here asks which one it is.
// Whoever hits an enemy adds to the same stacks, so friends build them up together. Harm from here is never a hit of its own: it puts nothing on by itself, but for what a cash-out spreads.
import type { Adventure, Note } from '../adventure';
import { ELEMENTALS, FAN, STACKS, SYNERGIES, type Element } from '../elementals';
import { far, round } from '../numbers';
import type { Player } from '../world';
import { enemiesNear, foesIn, harm, impsIn, isDown, KILLED, STRUCK, stun, weaponOf, WEAPONS, type Foe, type Struck } from './combat';
import { buildOf } from './build';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { heal as healWith, staffOf } from './healing';
import type { Imp } from './imps';

type Enemy = Imp | Foe;
/** An enemy as the browser knows it: its id, or 0 for a boss, and where it was. */
export type Mark = readonly [id: number, x: number, z: number];
export type StacksNews =
  /** All that is on enemies now, for each: its mark, then an element, how many stacks, and until when. Only when something changed. */
  | { t: 'on'; now: number; on: { at: Mark; has: [element: Element, many: number, ms: number][]; /** It burns for so long still. */ burns?: number }[] }
  /** A cash-out. to: whom it reached, in order. ms: how long a whirl pulls. */
  | { t: 'cash'; by: number; element: Element; at: Mark; to: Mark[]; reach: number; ms?: number; /** Whom it healed. */ healed?: number[] }
  /** These burn faster now. */
  | { t: 'fan'; who: Mark[] };

/** One element on one enemy. fed: the damage of the hits that put it on. */
interface Stack { many: number; until: number; fed: number; /** What is still to burn, and until when. */ left: number; ends: number; bite: number; /** Fanned since it was lit. */ fanned: boolean; /** Damage that it remembers. */ holds: number; by: Player }
interface World { on: Map<Enemy, Map<Element, Stack>>; later: { at: number; run: () => void }[]; whirls: { at: Enemy; x: number; z: number; until: number; who: Imp[] }[]; told: string }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { on: new Map(), later: [], whirls: [], told: '' }).get(adventure)!;
const tell = (adventure: Adventure, news: StacksNews, player?: Player) => { adventure.news('stacks', news as unknown as Note, player); };
const tenth = (n: number) => Math.round(n * 10) / 10;
const markOf = (who: Enemy): Mark => ['kind' in who ? who.id : 0, round(who.x), round(who.z)];
/** How often a burn bites. */
const BITE = 400;
/** How fast a whirl pulls, in tiles a second, and how near it brings them. */
const PULL = { speed: 7, near: 0.75 };
/** Nothing gets slower than this. */
const SLOWEST = 0.4;

const isGone = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp <= 0 || !impsIn(adventure).has(who.id) : !foesIn(adventure).has(who));
/** What an element has on an enemy, for others such as the tags. */
export const stacksOn = (adventure: Adventure, who: Enemy, element: Element): number => worldOf(adventure).on.get(who)?.get(element)?.many ?? 0;
export const isAblaze = (adventure: Adventure, who: Enemy): boolean => (worldOf(adventure).on.get(who)?.get('fire')?.left ?? 0) > 0;

/** Harm from an element. Whatever remembers damage hears of it too. */
function hurt(adventure: Adventure, player: Player, who: Enemy, damage: number, recalled = false) {
  if (damage < 0.05 || isGone(adventure, who)) return;
  if (!recalled) recall(adventure, who, damage);
  harm(adventure, player, who, tenth(damage));
}
function recall(adventure: Adventure, who: Enemy, damage: number) {
  for (const [element, s] of worldOf(adventure).on.get(who) ?? []) if (s.many > 0) s.holds += damage * (ELEMENTALS[element].hold.remembers ?? 0);
}

/** Health that someone gets back, as long as they have room for more. A crowd would heal without end. */
const room = new WeakMap<Player, { left: number; at: number }>();
function mend(adventure: Adventure, from: Player, to: Player, much: number) {
  const { once, each } = STACKS.heals, { now } = adventure, was = room.get(to), left = Math.min(once, (was?.left ?? once) + (now - (was?.at ?? now)) / 1000 * each), got = Math.min(left, much);
  if (got < 0.05) return;
  room.set(to, { left: left - (healWith(adventure, from, to, got, 'steal', null)), at: now });
}

/** Puts stacks on an enemy. damage: what the hit did. spread: it came from a cash-out, and doesn't make the next one stronger, or a crowd would make it grow without end. */
function put(adventure: Adventure, player: Player, who: Enemy, element: Element, many: number, damage: number, spread = false) {
  const { on } = worldOf(adventure), { now } = adventure, { hold } = ELEMENTALS[element];
  const all = on.get(who) ?? on.set(who, new Map()).get(who)!, s = all.get(element) ?? { many: 0, until: 0, fed: 0, left: 0, ends: 0, bite: 0, fanned: false, holds: 0, by: player };
  all.set(element, s);
  s.many = Math.min(Math.round(STACKS.full), s.many + many); s.until = now + STACKS.lasts; if (!spread) s.fed += damage; s.by = player;
  if (hold.burns) { if (s.left <= 0) s.bite = now + BITE; s.left += damage * hold.burns.part; s.ends = now + hold.burns.ms; s.fanned = false; }
}

/** What a hit with these elements does to everyone it hit. For a weapon this happens by itself. Anything else that hits, such as a dash, a burst or a throw, calls it. */
export function soak(adventure: Adventure, player: Player, elements: readonly Element[], hits: readonly { who: Enemy; damage: number }[], many = 1) {
  if (!elements.length) return;
  for (const { who, damage } of hits) {
    for (const element of elements) {
      const { hold } = ELEMENTALS[element], had = stacksOn(adventure, who, element);
      if (hold.heals && had) mend(adventure, player, player, damage * hold.heals * had);
      if (hold.shines && had) for (const o of enemiesNear(adventure, who, hold.shines.reach)) if (o !== who) hurt(adventure, player, o, damage * hold.shines.part * had);
      if (!isGone(adventure, who)) put(adventure, player, who, element, many, damage);
    }
    recall(adventure, who, damage);
  }
  for (const { who } of hits) if (!isGone(adventure, who)) ripe(adventure, who);
}
/** Cashes out whatever is full, one after another. */
function ripe(adventure: Adventure, who: Enemy) {
  const { on, later } = worldOf(adventure), full = [...on.get(who) ?? []].filter(([, s]) => s.many >= Math.round(STACKS.full)).map(([element]) => element).sort((a, b) => ELEMENTALS[a].turn - ELEMENTALS[b].turn);
  let wait = 0;
  for (const element of full) {
    // One before it may have set it off already.
    const paid = pay(adventure, who, element);
    if (!paid) continue;
    if (wait) later.push({ at: adventure.now + wait, run: () => cash(adventure, who, element, paid) }); else cash(adventure, who, element, paid);
    // What comes after a whirl waits until everyone is there.
    wait += ELEMENTALS[element].cash.whirls?.ms ?? STACKS.gap;
  }
}
/** What a cash-out has to work with. */
interface Paid { by: Player; fed: number; holds: number }
/** Takes the stacks off. What burns goes on burning. */
function pay(adventure: Adventure, who: Enemy, element: Element): Paid | null {
  const s = worldOf(adventure).on.get(who)?.get(element);
  if (!s || !s.many) return null;
  const paid = { by: s.by, fed: s.fed, holds: s.holds };
  s.many = 0; s.fed = 0; s.holds = 0;
  return paid;
}
function cash(adventure: Adventure, who: Enemy, element: Element, { by, fed, holds }: Paid) {
  const { cash: does } = ELEMENTALS[element], world = worldOf(adventure), { now } = adventure, much = fed * STACKS.cash, fell = isGone(adventure, who), at = { x: who.x, z: who.z };
  const reached: Enemy[] = [], reach = Math.max(does.area?.reach ?? 0, does.spreads?.reach ?? 0, does.whirls?.reach ?? 0);
  const near = reach ? enemiesNear(adventure, at, reach).filter(o => o !== who) : [], within = (o: Enemy, far_: number) => far(o, at) - ('kind' in o ? 0 : o.radius) <= far_;
  let healed: Player[] | undefined;
  if (does.jumps) {
    const { reach: leap, many } = does.jumps; let last: Enemy = who;
    while (reached.length < many) { const next = enemiesNear(adventure, last, leap).find(o => o !== who && !reached.includes(o)); if (!next) break; reached.push(last = next); }
  } else if (does.recalls && fell) { const next = enemiesNear(adventure, at, does.recalls.reach).find(o => o !== who); if (next) reached.push(next); } else reached.push(...near);
  if (does.heals) healed = [...adventure.players.values()].filter(p => !isDown(adventure, p) && (p === by || far(p, at) <= does.heals!.reach));
  // First what everyone sees, then what it does: that may defeat others, and they cash out in their turn.
  tell(adventure, { t: 'cash', by: by.id, element, at: markOf(who), to: reached.map(markOf), reach, ...(does.whirls && { ms: does.whirls.ms }), ...(healed && { healed: healed.map(p => p.id) }) });
  if (does.whirls) {
    const pulled = reached.filter((o): o is Imp => 'kind' in o);
    world.whirls.push({ at: who, ...at, until: now + does.whirls.ms, who: pulled });
    for (const o of [...(fell ? [] : [who]), ...pulled]) stun(adventure, o, does.whirls.stuns);
  }
  const touched = new Set<Enemy>(reached); if (!fell) touched.add(who);
  for (const { when, on, does: what } of SYNERGIES) if (when === element) {
    if (what === 'fans') fan(adventure, [...touched], on, does.whirls?.ms ?? 0);
    else for (const o of touched) { const paid = pay(adventure, o, on); if (paid) world.later.push({ at: now + STACKS.gap, run: () => cash(adventure, o, on, paid) }); }
  }
  if (does.spreads) for (const o of near) if (within(o, does.spreads.reach)) { const room = Math.round(STACKS.full) - 1 - stacksOn(adventure, o, element); put(adventure, by, o, element, Math.max(0, Math.min(room, does.spreads.stacks)), much * does.spreads.part, true); }
  if (does.recalls) { for (const o of fell ? reached : [who]) hurt(adventure, by, o, holds * STACKS.cash, true); }
  if (does.hits && !fell) hurt(adventure, by, who, much * does.hits);
  if (does.area) for (const o of near) if (within(o, does.area.reach)) hurt(adventure, by, o, much * does.area.part);
  if (does.jumps) for (const o of reached) hurt(adventure, by, o, much * does.jumps.part);
  if (does.heals) for (const p of healed!) mend(adventure, by, p, much * (p === by ? does.heals.part : does.heals.friends));
}
/** Wind gets into a fire, once for each time that it was lit. */
function fan(adventure: Adventure, who: readonly Enemy[], element: Element, wait: number) {
  worldOf(adventure).later.push({ at: adventure.now + wait, run: () => {
    const { on } = worldOf(adventure), { now } = adventure, lit: Enemy[] = [];
    for (const o of who) { const s = on.get(o)?.get(element); if (!s || s.left <= 0 || s.fanned || isGone(adventure, o)) continue; s.left *= 1 + FAN.more; s.ends = now + (s.ends - now) / Math.max(1, FAN.faster); s.fanned = true; lit.push(o); }
    if (lit.length) tell(adventure, { t: 'fan', who: lit.map(markOf) });
  } });
}

/** The hits of one swing are heard one by one, and count together at the end of the step. */
const swings = new WeakMap<Adventure, Map<Player, Struck[]>>();
STRUCK.push((adventure, struck) => {
  if (!buildOf(adventure, struck.player).slots.weapon?.elements?.length) return;
  const all = swings.get(adventure) ?? swings.set(adventure, new Map()).get(adventure)!, mine = all.get(struck.player);
  if (mine) mine.push(struck); else all.set(struck.player, [struck]);
});
/** Whether this is the last blow of their combo. */
const isLast = (adventure: Adventure, { player, move }: Struck) => { const name = weaponOf(wornBy(adventure, player)); return move === (staffOf(name)?.pulses.length ?? WEAPONS[name].moves.length) - 1; };
/** Whoever is defeated cashes out what is on them. Everyone who helped is told of it, and it happens once. */
KILLED.push((adventure, _player, imp) => {
  const all = worldOf(adventure).on.get(imp);
  if (!all) return;
  let wait = 60;
  for (const [element, s] of [...all].sort(([a], [b]) => ELEMENTALS[a].turn - ELEMENTALS[b].turn)) {
    if (s.many < STACKS.least) continue;
    const paid = pay(adventure, imp, element)!;
    worldOf(adventure).later.push({ at: adventure.now + wait, run: () => cash(adventure, imp, element, paid) });
    wait += STACKS.gap;
  }
  worldOf(adventure).on.delete(imp);
});

export const stacks: Feature = {
  gear: true,
  joined(adventure, player) { worldOf(adventure).told = ''; tell(adventure, { t: 'on', now: adventure.now, on: seen(adventure) }, player); },
  left(adventure, player) { swings.get(adventure)?.delete(player); },
  step(adventure) {
    const world = worldOf(adventure), { now } = adventure, mine = swings.get(adventure);
    const due = world.later.filter(o => o.at <= now);
    if (due.length) { world.later = world.later.filter(o => o.at > now); for (const o of due) o.run(); }
    if (mine?.size) { const all = [...mine]; mine.clear(); for (const [player, hit] of all) soak(adventure, player, buildOf(adventure, player).slots.weapon?.elements ?? [], hit, isLast(adventure, hit[0]!) ? Math.round(STACKS.last) : 1); }
    for (const [who, all] of world.on) {
      if (isGone(adventure, who)) { if ('kind' in who) who.slowed = 1; world.on.delete(who); continue; }
      let slow = 1;
      for (const [element, s] of all) {
        const { hold } = ELEMENTALS[element];
        if (s.many && now >= s.until) { s.many = 0; s.fed = 0; s.holds = 0; }
        if (s.left > 0 && now >= s.bite) {
          // As much as it takes to be over in time.
          const part = Math.min(1, BITE / Math.max(BITE, s.ends - now + BITE)), much = s.left * part;
          s.left = part >= 1 ? 0 : s.left - much; s.bite = now + BITE;
          hurt(adventure, s.by, who, much);
          if (isGone(adventure, who)) break;
        }
        if (hold.slows) slow -= hold.slows * s.many;
        if (!s.many && s.left <= 0) all.delete(element);
      }
      if ('kind' in who) who.slowed = Math.max(SLOWEST, slow);
      if (!all.size) world.on.delete(who);
    }
    world.whirls = world.whirls.filter(w => now < w.until);
    for (const w of world.whirls) {
      if (!isGone(adventure, w.at)) { w.x = w.at.x; w.z = w.at.z; }
      for (const imp of w.who) {
        if (isGone(adventure, imp)) continue;
        const dx = w.x - imp.x, dz = w.z - imp.z, gap = Math.hypot(dx, dz), speed = gap > PULL.near ? Math.min(PULL.speed, (gap - PULL.near) * 12) : 0;
        if (speed) { imp.vx = dx / gap * speed; imp.vz = dz / gap * speed; }
      }
    }
    const on = seen(adventure), told = JSON.stringify(on.map(o => [o.at[0], o.has.map(([e, n, ms]) => [e, n, Math.round((now + ms) / 500)]), o.burns && Math.round((now + o.burns) / 500)]));
    if (told !== world.told) { world.told = told; tell(adventure, { t: 'on', now, on }); }
  },
};
function seen(adventure: Adventure) {
  const { now } = adventure;
  return [...worldOf(adventure).on].filter(([who]) => !isGone(adventure, who)).map(([who, all]) => {
    const burns = Math.max(0, ...[...all.values()].map(s => (s.left > 0 ? Math.round(s.ends - now) : 0)));
    return { at: markOf(who), has: [...all].filter(([, s]) => s.many > 0).map(([e, s]): [Element, number, number] => [e, s.many, Math.round(s.until - now)]), ...(burns && { burns }) };
  }).filter(o => o.has.length || o.burns);
}
