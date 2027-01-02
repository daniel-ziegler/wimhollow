// On trial in the lab (/?test=rest&item=shadow-burst, ../element-tricks.ts): Shadow that climbs and falls fast, and wrecks one enemy, Radiance whose light grows with everyone it touches and helps friends in it (Fire is the one of stacks.ts with other numbers). stacks.ts keeps the stacks and asks here instead of its own rules.
import type { Adventure, Note } from '../adventure';
import { STEP_MS } from '../config';
import { giftOf, GLARE, GLOOM, harder, isBase, TRICKS } from '../element-tricks';
import { rulesFor } from '../elementals';
import { far, round } from '../numbers';
import type { Player } from '../world';
import { type Gift, plus } from '../shared-gifts';
import { buildOf } from './build';
import { enemiesNear, isDown, type Struck } from './combat';
import type { Feature } from './feature';
import { besideOf, gifted, giveTo, takeBack } from './gifts';
import { allWith, bendsOf, GLOOMS, hurt, isGone, markOf, marksOf, putOn, tell, type Enemy, type Mark } from './stacks';

/** turned: since when they point at somebody else, or null. base: on which side of the target the shadow stands, as an angle. */
interface Aim { who: Enemy; turned: number | null; base: number }
/** A light that is about to burst, from everyone in `on` who glowed as they were hit. */
interface Light { at: number; player: Player; swing: boolean; damage: number; on: Set<Enemy> }
interface World { aims: Map<Player, Aim>; blows: { at: number; player: Player; who: Enemy; damage: number }[]; lights: Light[]; /** How much of the Glow on an enemy is whose. The stack itself is all of it together. */ glows: Map<Enemy, Map<Player, number>>; told: string }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { aims: new Map(), blows: [], lights: [], glows: new Map(), told: '' }).get(adventure)!;

/** Everyone's shadow, and the target that it stands at. gifts: who stands in a light, and what they get. */
export type TricksNews = { t: 'light'; by: number; glow: number; touched: number } | Now;
export type Now = { t: 'now'; /** How many enemies burn, and how many of them have all the Fire that fits. */ fires: { all: number; full: number }; gifts: { who: number; gift: Gift }[]; shadows: { by: number; at: Mark; x: number; z: number; many: number; base: number }[] };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const aside = (player: Player, who: Enemy, dir: number) => Math.abs(wrap(Math.atan2(who.x - player.x, who.z - player.z) - dir));
function turnTo(adventure: Adventure, player: Player, who: Enemy): Aim {
  const aim: Aim = { who, turned: null, base: Math.atan2(who.x - player.x, who.z - player.z) + 0.7 }; worldOf(adventure).aims.set(player, aim); return aim;
}
const isSwing = (h: Struck | { who: Enemy }): h is Struck => 'dir' in h;
/** Their target stays until they turn away from it. Without one, it is the first that they hit. A swing comes to one enemy after the other, so one that it may still reach isn't missed yet. */
function aimed(adventure: Adventure, player: Player, hits: readonly (Struck | { who: Enemy })[]): Aim {
  const old = worldOf(adventure).aims.get(player), swing = hits.filter(isSwing), { now } = adventure, first = (swing[0] ?? hits[0]!).who;
  if (!old || isGone(adventure, old.who)) return turnTo(adventure, player, first);
  if (!swing.length) return old;
  const { dir } = swing[0]!, off = aside(player, old.who, dir), near = far(old.who, player) <= Math.max(...swing.map(h => far(h.who, player))) + GLOOM.near;
  if (!swing.some(h => h.who === old.who) && (!near || off > GLOOM.aside)) return turnTo(adventure, player, first);
  const other = swing.filter(h => h.who !== old.who).sort((a, b) => aside(player, a.who, dir) - aside(player, b.who, dir))[0];
  if (!other) { if (off < GLOOM.clear) old.turned = null; return old; }
  if (off - aside(player, other.who, dir) <= GLOOM.clear) { old.turned = null; return old; }
  old.turned ??= now;
  return now - old.turned >= GLOOM.turns ? turnTo(adventure, player, other.who) : old;
}
/** The shadow does the same hit once more. It puts nothing on. */
const copies = (adventure: Adventure, player: Player, who: Enemy, damage: number, many: number, part: number) => { if (many > 0 && damage > 0) worldOf(adventure).blows.push({ at: adventure.now + GLOOM.late, player, who, damage: damage * part * harder(many) }); };

GLOOMS.puts = (adventure, player, mine, hits, part) => {
  const alive = hits.filter(h => !isGone(adventure, h.who)); if (!alive.length) return;
  const { now } = adventure, { who } = aimed(adventure, player, alive), own = alive.filter(h => h.who === who); if (!own.length) return;
  const many = (mine.on.get(who)?.many ?? 0) + 1;
  mine.on.set(who, { more: [], many, most: GLOOM.shows, until: now + 20000, at: now });
  // A swing of their weapon comes to `swings` right after this.
  for (const h of own) if (!isSwing(h)) copies(adventure, player, who, h.damage, many, part);
};
GLOOMS.swings = (adventure, player, mine, hits, part) => { const { who } = aimed(adventure, player, hits), many = mine.on.get(who)?.many ?? 0; for (const h of hits) if (h.who === who) copies(adventure, player, who, h.damage, many, part); };

/** What their light gives: what the weapon picks, and a part of what each patch beside a Radiance patch does. */
function lightOf(adventure: Adventure, player: Player, part: number): Gift {
  const { weapon, offhand } = buildOf(adventure, player).slots, item = weapon?.item ?? offhand?.item;
  return plus(item ? giftOf(item) : {}, besideOf(adventure, player, of => of === 'radiance_patch' || of === 'greater_radiance', part));
}
/** Glow of one player on somebody, and the stack for everyone to see. */
function glowsOn(adventure: Adventure, player: Player, who: Enemy, more: number) {
  const { glows } = worldOf(adventure), s = putOn(adventure, player, who, 'radiance'), own = glows.get(who) ?? glows.set(who, new Map()).get(who)!;
  own.set(player, (own.get(player) ?? 0) + more); s.many += more;
}
const ownGlow = (adventure: Adventure, player: Player, who: Enemy) => worldOf(adventure).glows.get(who)?.get(player) ?? 0;
GLOOMS.glares = (adventure, player, hits) => {
  const w = worldOf(adventure), { now } = adventure, swing = isSwing(hits[0] ?? {} as Struck);
  for (const { who, damage } of hits) {
    if (isGone(adventure, who)) continue;
    if (ownGlow(adventure, player, who) > 0) {
      let light = w.lights.find(l => l.player === player && l.swing === swing && (swing || l.at === now + GLARE.after));
      if (!light) w.lights.push(light = { at: now + GLARE.after, player, swing, damage: 0, on: new Set() });
      light.damage = Math.max(light.damage, damage); light.on.add(who);
    }
    glowsOn(adventure, player, who, 1);
  }
};
/** One light, however many it comes from: each enemy in it is hurt once. It counts only the Glow of whoever it belongs to, or four people with Radiance would each have the light of all four. It puts no Glow on and sets nothing off, and the buff is always the same size, so the two can't drive each other up. */
function shine(adventure: Adventure, { player, damage, on }: Light) {
  const from = [...on].filter(who => !isGone(adventure, who)); if (!from.length) return;
  const near = new Set(from.flatMap(who => enemiesNear(adventure, who, GLARE.reach))), glow = [...near].reduce((sum, who) => sum + ownGlow(adventure, player, who), 0);
  tell(adventure, { t: 'shine', by: player.id, at: from.map(who => ({ at: markOf(who), reach: GLARE.reach, many: Math.min(5, 1 + glow / 12) })), ...(glow >= 40 && { big: true as const }) });
  for (const p of adventure.players.values()) if (!isDown(adventure, p) && (p === player || from.some(who => far(p, who) <= GLARE.reach))) giveTo(adventure, player, p, 'light', lightOf(adventure, player, p === player ? GLARE.keeps : GLARE.shares), GLARE.lasts);
  for (const who of near) hurt(adventure, player, who, damage * GLARE.part * glow, 'radiance');
  adventure.news('tricks', { t: 'light', by: player.id, glow: Math.round(glow), touched: near.size } satisfies TricksNews as unknown as Note);
}

export const tricks: Feature = {
  gear: true,
  left(adventure, player) { const w = worldOf(adventure); w.aims.delete(player); for (const own of w.glows.values()) own.delete(player); w.blows = w.blows.filter(b => b.player !== player); w.lights = w.lights.filter(l => l.player !== player); },
  step(adventure) {
    if (!TRICKS.on) return;
    const w = worldOf(adventure), { now } = adventure, due = w.blows.filter(b => b.at <= now), second = STEP_MS / 1000;
    w.blows = w.blows.filter(b => b.at > now);
    for (const { player, who, damage } of due) hurt(adventure, player, who, damage, 'shadow');
    if (isBase()) for (const player of adventure.players.values()) { const mine = marksOf(adventure, player); if (mine) for (const [who, own] of mine.on) { own.many = own.many * (1 - (now - own.at > GLOOM.rests ? GLOOM.drops : GLOOM.fades)) ** second - GLOOM.ends * second; if (own.many <= 0) mine.on.delete(who); } }
    for (const [player, aim] of w.aims) if (!isBase() || isGone(adventure, aim.who) || isDown(adventure, player)) w.aims.delete(player);
    const lights = w.lights.filter(l => l.at <= now); w.lights = w.lights.filter(l => l.at > now);
    if (isBase()) {
      for (const light of lights) shine(adventure, light);
      const all = allWith(adventure, 'radiance'), lit = new Set(all.map(([who]) => who)); for (const who of w.glows.keys()) if (!lit.has(who)) w.glows.delete(who);
      for (const [who, s] of all) {
        const own = w.glows.get(who); if (own) for (const [player, many] of own) { const left = many * (1 - GLARE.fades) ** second - GLARE.ends * second; if (left > 0) own.set(player, left); else own.delete(player); }
        s.many = own ? [...own.values()].reduce((a, b) => a + b, 0) : 0; if (s.many <= 0) s.until = now;
      }
    } else takeBack(adventure, 'light');
    const shadows = [...w.aims].flatMap(([player, { who, base }]) => { const own = marksOf(adventure, player)?.on.get(who); return own ? [{ by: player.id, at: markOf(who), x: round(who.x), z: round(who.z), many: Math.ceil(own.many), base: round(base) }] : []; });
    const gifts = gifted(adventure);
    const burning = allWith(adventure, 'fire').map(([, s]) => s.many >= rulesFor('fire', bendsOf(adventure, s.by)).most), fires = { all: burning.length, full: burning.filter(Boolean).length };
    const news: TricksNews = { t: 'now', shadows, gifts, fires }, told = JSON.stringify(news); if (told !== w.told) { w.told = told; adventure.news('tricks', news as unknown as Note); }
  },
};
