// On trial in the lab (/?test=rest&item=shadow-burst, ../element-tricks.ts): Shadow that climbs and falls fast, and wrecks one enemy. stacks.ts keeps the stacks and asks here instead of its own rules.
import type { Adventure, Note } from '../adventure';
import { STEP_MS } from '../config';
import { GLOOM, harder, isGloom, TRICKS } from '../element-tricks';
import { far, round } from '../numbers';
import type { Player } from '../world';
import { isDown, type Struck } from './combat';
import type { Feature } from './feature';
import { GLOOMS, hurt, isGone, markOf, marksOf, type Enemy, type Mark } from './stacks';

/** turned: since when they point at somebody else, or null. base: on which side of the target the shadow stands, as an angle. */
interface Aim { who: Enemy; turned: number | null; base: number }
interface World { aims: Map<Player, Aim>; blows: { at: number; player: Player; who: Enemy; damage: number }[]; told: string }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { aims: new Map(), blows: [], told: '' }).get(adventure)!;

/** Everyone's shadow, and the target that it stands at. */
export type TricksNews = { t: 'now'; shadows: { by: number; at: Mark; x: number; z: number; many: number; base: number }[] };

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

export const tricks: Feature = {
  gear: true,
  left(adventure, player) { const w = worldOf(adventure); w.aims.delete(player); w.blows = w.blows.filter(b => b.player !== player); },
  step(adventure) {
    if (!TRICKS.on) return;
    const w = worldOf(adventure), { now } = adventure, due = w.blows.filter(b => b.at <= now), second = STEP_MS / 1000;
    w.blows = w.blows.filter(b => b.at > now);
    for (const { player, who, damage } of due) hurt(adventure, player, who, damage, 'shadow');
    if (isGloom()) for (const player of adventure.players.values()) { const mine = marksOf(adventure, player); if (mine) for (const [who, own] of mine.on) { own.many = own.many * (1 - GLOOM.fades) ** second - GLOOM.ends * second; if (own.many <= 0) mine.on.delete(who); } }
    for (const [player, aim] of w.aims) if (!isGloom() || isGone(adventure, aim.who) || isDown(adventure, player)) w.aims.delete(player);
    const shadows = [...w.aims].flatMap(([player, { who, base }]) => { const own = marksOf(adventure, player)?.on.get(who); return own ? [{ by: player.id, at: markOf(who), x: round(who.x), z: round(who.z), many: Math.ceil(own.many), base: round(base) }] : []; });
    const news: TricksNews = { t: 'now', shadows }, told = JSON.stringify(news); if (told !== w.told) { w.told = told; adventure.news('tricks', news as unknown as Note); }
  },
};
