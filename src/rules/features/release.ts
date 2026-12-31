// What Shift does with the newer kind of gear: a pendant lets its energy go. Yellow is a Rush, in which their main hand is faster (features/energy.ts) and every swing that hits gives some back. Blue is a Surge: it spends a lot, and waits for the next right click, which is stronger. Shift never does that click itself. White is a Flit: a few more dashes are ready at once, which cut whoever is in their way (features/flit.ts).
// The numbers are in RELEASES (rules/spirit.ts).
import type { Adventure, Note } from '../adventure';
import { rightOf } from '../clicks';
import { energyIn } from '../items';
import type { Element } from '../patchwork';
import { dashesWith, RELEASES, rushWith, SPIRIT, type Energy } from '../spirit';
import type { Player } from '../world';
import type { Ability } from './abilities';
import { buildOf, FOR_NOW, type SlotBuild } from './build';
import { attackOf, isDown, rearm, STRUCK } from './combat';
import type { Feature } from './feature';
import { hasUsed } from './first-energy';
import { wornBy } from './gear';
import { refill, spend } from './spirit';

/** What everyone hears: this person's energy is let go for so many milliseconds, or until it is used (null), or it is used up (0). dashes: how many a Flit gives. more: one that is there already goes on for that long from now. */
export interface ReleaseNews { by: number; kind: Energy; ms: number | null; more?: true; dashes?: number; /** What the pendant has from the board. */ element?: Element; /** A Kettle Drum goes along with it, which has a ring of its own. */ drums?: true; /** Only in your own browser: Shift was pressed again while a Surge waits, so it flares once more. */ again?: true }
interface On { kind: Energy; /** When it began. */ at: number; until: number; /** The last attack that gave some back, see attackOf(). */ swing: number }
const on = new WeakMap<Player, On>();
/** A dash that someone began in the last moment of a Flit may be heard so much later. Milliseconds. */
const LATE = 300;
/** Called when someone lets their energy go. */
export const LET_GO: ((adventure: Adventure, player: Player, kind: Energy) => void)[] = [];
const tell = (adventure: Adventure, news: ReleaseNews) => { adventure.news('release', news as unknown as Note); };
/** Their lines in ABILITIES (abilities.ts), which this file must not load, because that one loads this. */
export const release = (kind: Energy): Ability => ({
  get wait() { return RELEASES[kind].wait; },
  use(adventure, player) {
    if (kind === 'blue') {
      // One at a time, and only with a right click that can use it. With a Kettle Drum, Shift hits by itself, so it works again while a Surge waits, which gets no stronger.
      if (isOn(adventure, player, 'blue') && !buildOf(adventure, player).slots.pendant?.drums) { adventure.say(player, 'Your Surge is ready. Your next right click uses it.'); return false; }
      if (!rightOf(wornBy(adventure, player).weapon ?? null)) { adventure.say(player, 'Surge needs a weapon with a right click.'); return false; }
    }
    if (kind === 'white' && !player.boots) { adventure.say(player, 'Flit needs boots that can dash.'); return false; }
    if (!spend(adventure, player, RELEASES[kind].costs)) return false;
    const lasts = kind === 'blue' ? null : RELEASES[kind].lasts, pendant = buildOf(adventure, player).slots.pendant;
    on.set(player, { kind, at: adventure.now, until: adventure.now + (lasts ?? Infinity) + (kind === 'white' ? LATE : 0), swing: -1 });
    tell(adventure, { by: player.id, kind, ms: lasts, ...(kind === 'blue' && buildOf(adventure, player).slots.pendant?.drums && { drums: true as const }), ...(kind === 'white' && { dashes: player.extra = dashesWith(pendant?.drums) }), ...(pendant?.elements[0] && { element: pendant.elements[0] }) });
    rearm(adventure, player);
    if (kind !== 'blue') hasUsed(adventure, player, kind);
    for (const heard of LET_GO) heard(adventure, player, kind);
    return true;
  },
});
const isOn = (adventure: Adventure, player: Player, kind: Energy) => { const has = on.get(player); return has?.kind === kind && has.until > adventure.now ? has : null; };

/** Whether they are in a Flit, and its end once all of its dashes are used. */
export const flits = (adventure: Adventure, player: Player): boolean => !!isOn(adventure, player, 'white');
export function flitted(adventure: Adventure, player: Player) { on.delete(player); tell(adventure, { by: player.id, kind: 'white', ms: 0 }); }
/** Their Shift came to nothing after all, although their browser shows it already. */
export const refuse = (adventure: Adventure, player: Player, kind: Energy) => { if (!isOn(adventure, player, kind)) adventure.news('release', { by: player.id, kind, ms: 0 } satisfies ReleaseNews as unknown as Note, player); };
/** Whether they are in a Rush. */
export const rushes = (adventure: Adventure, player: Player): boolean => !!isOn(adventure, player, 'yellow');
/** Their Rush goes on for so much longer, but never more than `longest` in all. */
export function prolong(adventure: Adventure, player: Player, ms: number, longest: number) {
  const rush = isOn(adventure, player, 'yellow');
  if (!rush) return;
  const until = Math.max(rush.until, Math.min(rush.until + ms, rush.at + longest));
  if (until === rush.until) return;
  rush.until = until; tell(adventure, { by: player.id, kind: 'yellow', ms: until - adventure.now, more: true });
}
/** How many times as strong their next right click is. */
export const surgeOf = (adventure: Adventure, player: Player): number => (SPIRIT.on && isOn(adventure, player, 'blue') ? RELEASES.blue.stronger : 1);
/** The right click that took a Surge: which attack it is, since when, and whom the element of the pendant has reached with it. */
const taken = new WeakMap<Player, { attack: number; at: number; met: Set<object> }>();
/** That right click has the element of the pendant for at least so long, because an arrow is still on its way when the next swing begins. While it has reached nobody, the next blows have it instead, because the right click of a harp or of the daggers hits nobody itself. Never longer than `most`. Milliseconds. */
const TAKEN = { least: 700, most: 3500 };
/** That right click took the Surge. */
export function surged(adventure: Adventure, player: Player) { on.delete(player); taken.set(player, { attack: attackOf(adventure, player), at: adventure.now, met: new Set() }); hasUsed(adventure, player, 'blue'); tell(adventure, { by: player.id, kind: 'blue', ms: 0 }); }
/** The main hand with the element of the pendant as well, so that everything it does looks like it too. */
export function lentTo(weapon: SlotBuild, pendant: SlotBuild | null, kind: 'yellow' | 'blue', once?: Set<object>): SlotBuild {
  const element = pendant?.elements[0];
  if (!element) return weapon;
  const elements = weapon.elements.includes(element) ? weapon.elements : [...weapon.elements, element], only = elements !== weapon.elements && !weapon.embers?.includes(element);
  return { ...weapon, elements, element: elements[0]!, lent: { element, only, many: RELEASES[kind].stacks * (pendant.level ?? 1), ...(once && { once }) } };
}
FOR_NOW.push((adventure, player, build) => {
  const { weapon, pendant } = build.slots;
  if (!SPIRIT.on || !weapon || !pendant?.elements.length) return build;
  const surge = taken.get(player), since = surge ? adventure.now - surge.at : Infinity, right = surge && since < TAKEN.most && (since < TAKEN.least || !surge.met.size || attackOf(adventure, player) === surge.attack);
  if (!right && !isOn(adventure, player, 'yellow')) return build;
  return { ...build, slots: { ...build.slots, weapon: right ? lentTo(weapon, pendant, 'blue', surge.met) : lentTo(weapon, pendant, 'yellow') } };
});
STRUCK.push((adventure, { player }) => {
  const rush = isOn(adventure, player, 'yellow');
  // One attack counts once, however many it meets and however often it hits, as a beam or a spin does.
  const attack = attackOf(adventure, player);
  if (!rush || rush.swing === attack) return;
  rush.swing = attack; refill(adventure, player, rushWith(buildOf(adventure, player).slots.pendant?.efficacy).gives);
});
export const letGo: Feature = {
  gear: true,
  joined(adventure, player) { for (const other of adventure.players.values()) { const element = buildOf(adventure, other).slots.pendant?.elements[0]; if (isOn(adventure, other, 'blue')) adventure.news('release', { by: other.id, kind: 'blue', ms: null, ...(element && { element }) } satisfies ReleaseNews as unknown as Note, player); } },
  left(_, player) { on.delete(player); taken.delete(player); },
  step(adventure) {
    if (!SPIRIT.on) return;
    for (const player of adventure.players.values()) {
      const has = on.get(player);
      // Whoever falls or takes the pendant off loses it.
      if (has && (isDown(adventure, player) || energyIn(wornBy(adventure, player).pendant) !== has.kind)) { on.delete(player); tell(adventure, { by: player.id, kind: has.kind, ms: 0 }); }
    }
  },
};
