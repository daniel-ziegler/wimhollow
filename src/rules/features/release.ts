// What Shift does with the newer kind of gear: a pendant lets its energy go. Yellow is a Rush, in which their main hand is faster (features/energy.ts) and every swing that hits gives some back. Blue is a Surge: it spends a lot, and waits for the next right click, which is stronger. Shift never does that click itself.
// The numbers are in RELEASES (rules/spirit.ts).
import type { Adventure, Note } from '../adventure';
import { rightOf } from '../clicks';
import { energyIn } from '../items';
import { RELEASES, SPIRIT, type Energy } from '../spirit';
import type { Player } from '../world';
import type { Ability } from './abilities';
import { buildOf } from './build';
import { foesIn, harm, impsIn, isDown, PARRIES, rearm, STRUCK } from './combat';
import type { Feature } from './feature';
import { hasUsed } from './first-energy';
import { wornBy } from './gear';
import { refill, spend } from './spirit';
import { dealsAs } from './sources';

/** What everyone hears: this person's energy is let go for so many milliseconds, or until it is used (null), or it is used up (0). more: one that is there already goes on for that long from now. */
export interface ReleaseNews { by: number; kind: Energy; ms: number | null; more?: true; /** A Kettle Drum goes along with it, which has a ring of its own. */ drums?: true; /** Only in your own browser: Shift was pressed again while a Surge waits, so it flares once more. */ again?: true }
interface On { kind: Energy; /** When it began. */ at: number; until: number; /** The last swing that gave some back. */ swing: number }
const on = new WeakMap<Player, On>();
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
    if (!spend(adventure, player, RELEASES[kind].costs)) return false;
    const lasts = kind === 'yellow' ? RELEASES.yellow.lasts : null;
    on.set(player, { kind, at: adventure.now, until: adventure.now + (lasts ?? Infinity), swing: 0 });
    tell(adventure, { by: player.id, kind, ms: lasts, ...(kind === 'blue' && buildOf(adventure, player).slots.pendant?.drums && { drums: true as const }) });
    rearm(adventure, player);
    if (kind === 'yellow') hasUsed(adventure, player, kind);
    for (const heard of LET_GO) heard(adventure, player, kind);
    return true;
  },
});
const isOn = (adventure: Adventure, player: Player, kind: Energy) => { const has = on.get(player); return has?.kind === kind && has.until > adventure.now ? has : null; };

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
/** That right click took the Surge. */
export function surged(adventure: Adventure, player: Player) { on.delete(player); hasUsed(adventure, player, 'blue'); tell(adventure, { by: player.id, kind: 'blue', ms: 0 }); }
// The right click of a shield is a block. So the Surge waits for the next blow that it meets, stops it whole and sends it back.
PARRIES.push((adventure, player, foe, damage) => {
  const power = surgeOf(adventure, player), who = impsIn(adventure).get(foe) ?? [...foesIn(adventure)].find(({ mind }) => mind?.id === foe);
  if (power <= 1) return false;
  surged(adventure, player);
  if (who) dealsAs('ability', () => { harm(adventure, player, who, Math.round(damage * power)); });
  return true;
});

STRUCK.push((adventure, { player }) => {
  const rush = isOn(adventure, player, 'yellow');
  // One swing counts once, however many it meets.
  if (!rush || rush.swing === adventure.now) return;
  rush.swing = adventure.now; refill(adventure, player, RELEASES.yellow.gives);
});
export const letGo: Feature = {
  gear: true,
  joined(adventure, player) { for (const other of adventure.players.values()) if (isOn(adventure, other, 'blue')) adventure.news('release', { by: other.id, kind: 'blue', ms: null } satisfies ReleaseNews as unknown as Note, player); },
  left(_, player) { on.delete(player); },
  step(adventure) {
    if (!SPIRIT.on) return;
    for (const player of adventure.players.values()) {
      const has = on.get(player);
      // Whoever falls or takes the pendant off loses it.
      if (has && (isDown(adventure, player) || energyIn(wornBy(adventure, player).pendant) !== has.kind)) { on.delete(player); tell(adventure, { by: player.id, kind: has.kind, ms: 0 }); }
    }
  },
};
