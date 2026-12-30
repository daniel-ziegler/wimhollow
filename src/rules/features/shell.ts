// The shell of a Nutshell Pie, in worlds with gear. It takes the first hit of an enemy completely, breaks, and grows back once nothing has hit its wearer for a while.
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { HURT, WARDS } from './combat';
import type { Feature } from './feature';
import { fedOf } from './fed';

/** back: so long without a hit until it is there again. grows: how long it takes to close after someone ate the pie. In milliseconds. */
export const SHELL = { back: 20_000, grows: 900 } as const;
/** back: in how many milliseconds it is whole again. broke: it took a hit right now. */
export interface ShellNews { by: number; back: number; broke?: true }

/** From when on the shell of each person can take a hit. */
const states = new WeakMap<Adventure, Map<Player, number>>();
const whole = (adventure: Adventure) => states.get(adventure) ?? states.set(adventure, new Map()).get(adventure)!;
/** Whose pie works. A broken shell takes as long as ever to come back, also when they ate something else in between. */
const had = new WeakSet<Player>();
function wait(adventure: Adventure, player: Player, back: number, broke = false) {
  whole(adventure).set(player, adventure.now + back);
  adventure.news('shell', { by: player.id, back, ...(broke && { broke }) } satisfies ShellNews as unknown as Note);
}

WARDS.push((adventure, player) => {
  const from = whole(adventure).get(player);
  if (from === undefined || from > adventure.now || !fedOf(player).shell) return false;
  wait(adventure, player, SHELL.back, true);
  return true;
});
HURT.push((adventure, player) => { if (fedOf(player).shell && whole(adventure).has(player)) wait(adventure, player, SHELL.back); });

export const shell: Feature = {
  gear: true,
  joined(adventure, player) { for (const [other, from] of whole(adventure)) if (from > adventure.now) adventure.news('shell', { by: other.id, back: from - adventure.now } satisfies ShellNews as unknown as Note, player); },
  left(adventure, player) { whole(adventure).delete(player); had.delete(player); },
  step(adventure) {
    const all = whole(adventure);
    for (const player of adventure.players.values()) {
      const has = !!fedOf(player).shell;
      if (has && !had.has(player)) { had.add(player); wait(adventure, player, Math.max(SHELL.grows, (all.get(player) ?? 0) - adventure.now)); } else if (!has) had.delete(player);
    }
  },
};
