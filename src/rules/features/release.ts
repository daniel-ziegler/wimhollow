// What Shift does with the newer kind of gear: a pendant lets its energy go. Yellow is a Rush, in which every swing that hits gives some back. Blue is a Surge: it spends a lot, and the next thing that costs energy is much stronger.
// The numbers are in RELEASES (rules/spirit.ts).
import type { Adventure, Note } from '../adventure';
import { RELEASES, SPIRIT, type Energy } from '../spirit';
import type { Player } from '../world';
import type { Ability } from './abilities';
import { isDown, STRUCK } from './combat';
import type { Feature } from './feature';
import { surge } from './glow';
import { refill, spend } from './spirit';

/** What everyone hears: this person's energy is let go for so many milliseconds, or used up. */
export interface ReleaseNews { by: number; kind: Energy; ms: number }
interface On { kind: Energy; until: number; /** The last swing that gave some back. */ swing: number }
const on = new WeakMap<Player, On>();
/** How long one use of an ability can still hit, in milliseconds. */
const HITS_FOR = 1700;
const tell = (adventure: Adventure, news: ReleaseNews) => { adventure.news('release', news as unknown as Note); };
/** Their lines in ABILITIES (abilities.ts), which this file must not load, because that one loads this. */
export const release = (kind: Energy): Ability => ({
  get wait() { return RELEASES[kind].wait; },
  use(adventure, player) {
    if (kind === 'blue' && !spend(adventure, player, RELEASES.blue.costs)) return false;
    const { lasts } = RELEASES[kind];
    on.set(player, { kind, until: adventure.now + lasts, swing: 0 });
    tell(adventure, { by: player.id, kind, ms: lasts });
    return true;
  },
});
const isOn = (adventure: Adventure, player: Player, kind: Energy) => { const has = on.get(player); return has?.kind === kind && has.until > adventure.now ? has : null; };

/** Someone uses energy: how many times as strong that is. It takes the Surge that was waiting. */
export function surged(adventure: Adventure, player: Player): number {
  if (!SPIRIT.on || !isOn(adventure, player, 'blue')) return 1;
  on.delete(player); tell(adventure, { by: player.id, kind: 'blue', ms: 0 });
  return RELEASES.blue.stronger;
}
/** Makes a right click as strong as that, whose hits come over the next moment. Returns whether a Surge was waiting, which surged() then takes. */
export function surgeInto(adventure: Adventure, player: Player): boolean {
  const waits = SPIRIT.on && !!isOn(adventure, player, 'blue');
  if (waits) surge(adventure, player, HITS_FOR, RELEASES.blue.stronger);
  return waits;
}

STRUCK.push((adventure, { player }) => {
  const rush = isOn(adventure, player, 'yellow');
  // One swing counts once, however many it meets.
  if (!rush || rush.swing === adventure.now) return;
  rush.swing = adventure.now; refill(adventure, player, RELEASES.yellow.gives);
});
export const letGo: Feature = {
  gear: true,
  left(_, player) { on.delete(player); },
  step(adventure) { if (SPIRIT.on) for (const player of adventure.players.values()) if (on.has(player) && isDown(adventure, player)) { const { kind } = on.get(player)!; on.delete(player); tell(adventure, { by: player.id, kind, ms: 0 }); } },
};
