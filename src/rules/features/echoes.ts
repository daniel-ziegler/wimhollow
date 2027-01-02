// Strikes that nobody swings themselves: an echo of someone's hit, or a piece of gear that a patch uses for free. A ghost of them steps out and does it (client/view/features/echoes.ts). Only in worlds with gear.
// Whatever acts for free calls strike() and says which move, with which element, at whom, and what it does. Nothing else has to know how that looks. The blow lands when the ghost's weapon does.
import type { Adventure, Note } from '../adventure';
import type { ItemId, WearSlot } from '../items';
import { round } from '../numbers';
import { wrap } from './imps';
import type { Player } from '../world';
import type { Element } from './build';
import { bladeOf, sweepTime, touches } from './blade-way';
import { enemiesNear, isWeapon, WEAPONS, type Weapon } from './combat';
import type { Feature } from './feature';
import { dealsAs } from './sources';

/** In milliseconds. lead: from a ghost's first moment until it strikes. gap: the next one comes at least this much later, so that many go off like a ripple. most: but none waits longer than this. shows: how many ghosts one strike shows, only for trying how many look.
 * draws: its wind-up takes so many times as long as that of a person, for a quick swing. slows: so fast it goes on once its blow has been there for `keeps`. */
export const ECHO = { lead: 320, gap: 75, most: 420, shows: 1, draws: 1.8, slows: 0.4, keeps: 50 };
/** How long before or after its blow lands a ghost's weapon is where a person's would be `ms` from theirs. The drawing goes the same way (view/features/echoes.ts). */
const ghostly = (ms: number, contact: number, lead: number) => ms < 0 ? Math.max(1, Math.min(lead * 0.8, contact * ECHO.draws)) * (Math.max(0, 1 + ms / contact) ** 0.8 - 1) : ms < ECHO.keeps ? ms : ECHO.keeps + (ms - ECHO.keeps) / ECHO.slows;
type Enemy = ReturnType<typeof enemiesNear>[number];
/** Hits each of these as the ghost's blade comes to them (rules/features/blade-way.ts), or all at once if it doesn't sweep. from: where the swing goes around. then: what happens once, after the last. */
export type Through = (from: { x: number; z: number }, found: readonly Enemy[], hit: (who: Enemy) => void, then: () => void) => void;

/** What the browser hears. x, z, dir: where they stood and which way it goes. to: whom it is for. slot: which piece it uses, and move: which of its moves. wait: until it begins. beside: it stays at their side and goes the same way. stays: it was left behind at x, z, and strikes from right there. dark: it is no ghost but their shadow, and how deep it is, from 0 to 1. way: which side of its target it comes from, as an angle, for one that comes and goes for a single hit. */
export interface EchoNews { by: number; x: number; z: number; dir: number; to: { x: number; z: number } | null; item: ItemId; slot: WearSlot; move: number; element: Element | null; wait: number; lead: number; beside?: true; stays?: true; dark?: number; way?: number; /** It comes from the other side, see turned.ts. */ turned?: true; /** Only for a shadow: one of those that stand there besides the first, and how long it still stays, in milliseconds. */ twin?: number; goes?: number }
export interface Strike { twin?: number; goes?: number;  item: ItemId; slot: WearSlot; /** Without one, the moves of a combo take turns. */ move?: number; element: Element | null; dir: number; to: { x: number; z: number } | null; /** It stays at their side and goes the same way, instead of around whom it strikes. */ beside?: true; /** It was left behind here, and strikes from right there. */ stays?: { x: number; z: number }; /** It is no ghost but their shadow, and so deep, from 0 to 1. */ dark?: number; /** Which side of its target it comes from. */ way?: number; /** It comes from the other side, see turned.ts. */ turned?: boolean | undefined }

interface World { due: { at: number; player: Player; run: () => void }[]; people: Map<Player, { free: number; turn: number }> }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { due: [], people: new Map() }).get(adventure)!;

/** A ghost of someone does this. run: what it does, once its weapon is there. For whoever hits several, `through` does it one after the other. */
export function strike(adventure: Adventure, player: Player, { item, slot, move, element, dir, to, beside, stays, dark, way, turned, twin, goes }: Strike, run: (through: Through) => void) {
  const { due, people } = worldOf(adventure), { now } = adventure, mine = people.get(player) ?? people.set(player, { free: 0, turn: 0 }).get(player)!;
  const own = move ?? (isWeapon(item) ? mine.turn++ % WEAPONS[item].moves.length : 0), weapon: Weapon | null = slot === 'weapon' && isWeapon(item) ? WEAPONS[item] : null, blow = weapon?.moves[own], blade = blow && isWeapon(item) ? bladeOf(item, own, turned) : null;
  /** From when it begins to touch anyone, counted from its blow. */
  const early = blade ? Math.min(0, ghostly(sweepTime(blade, blow!.arc ?? weapon!.arc).from, blow!.contact, ECHO.lead)) : 0;
  const show = () => {
    const at = Math.min(Math.max(now, mine.free), now + ECHO.most), wait = at - now;
    mine.free = at + ECHO.gap;
    adventure.news('echoes', { by: player.id, x: round((stays ?? player).x), z: round((stays ?? player).z), dir: round(dir), to: to && { x: round(to.x), z: round(to.z) }, item, slot, move: own, element, wait: Math.round(wait), lead: ECHO.lead, ...(beside && { beside }), ...(stays && { stays: true }), ...(dark !== undefined && { dark: round(dark) }), ...(way !== undefined && { way: round(way) }), ...(turned && { turned: true as const }), ...(twin && { twin, goes: Math.round(goes ?? 0) }) } satisfies EchoNews as unknown as Note);
    return wait;
  };
  const lands = now + show() + ECHO.lead, through: Through = (from, found, hit, then) => {
    if (!blade || found.length < 2) { found.forEach(hit); then(); return; }
    const arc = blow!.arc ?? weapon!.arc, times = found.map(who => { const way = wrap(Math.atan2(who.x - from.x, who.z - from.z) - dir); return lands + ghostly(touches(blade, Math.max(-arc, Math.min(arc, way))), blow!.contact, ECHO.lead); });
    // Whoever fell or was thrown far off meanwhile isn't there anymore.
    found.forEach((who, i) => later(times[i]!, () => { if (enemiesNear(adventure, who, 0.5).includes(who)) hit(who); }));
    later(Math.max(...times), then);
  }, as = (act: () => void) => () => { dealsAs('patch', act); }, later = (at: number, act: () => void) => { if (at <= adventure.now) act(); else worldOf(adventure).due.push({ at, player, run: as(act) }); };
  due.push({ at: lands + early, player, run: as(() => run(through)) });
  for (let more = 1; more < ECHO.shows; more++) show();
}

export const echoes: Feature = {
  gear: true,
  left(adventure, player) { const world = worldOf(adventure); world.people.delete(player); world.due = world.due.filter(d => d.player !== player); },
  step(adventure) {
    const world = worldOf(adventure);
    if (!world.due.length) return;
    const now = world.due.filter(d => d.at <= adventure.now);
    world.due = world.due.filter(d => d.at > adventure.now);
    now.sort((a, b) => a.at - b.at);
    for (const { run } of now) run();
  },
};
