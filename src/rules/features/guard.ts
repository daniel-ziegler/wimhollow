// The red line that shows whom an enemy turns to, whom each goes for, and who has what in their off-hand. Only in worlds with gear.
// grudges.ts says whom enemies go for, and shield-throw.ts has what a shield does.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { impsIn, isDown, mindsIn } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { grudgesOf, type Aggro, type Line } from './grudges';

/** What everyone has in their off-hand, every red line, and who has aggro. Sent whenever any of it changes. */
export interface GuardNews { offhand: [who: number, item: ItemId][]; lines: Line[]; /** Whom each enemy goes for, and who may be next. */ aggro: Aggro[] }
const told = new WeakMap<Adventure, string>();

export const guard: Feature = {
  gear: true,
  joined(adventure) { told.delete(adventure); },
  left(adventure, player) { grudgesOf(adventure).forgive(player.id); },
  step(adventure) {
    const grudges = grudgesOf(adventure), imps = impsIn(adventure), bosses = new Set(mindsIn(adventure).map(({ mind }) => mind.id)), offhand: [number, ItemId][] = [];
    for (const foe of [...grudges.foes]) if (foe <= 0 ? !bosses.has(foe) : !imps.get(foe)?.hp || imps.get(foe)!.returning) grudges.forget(foe);
    for (const player of adventure.players.values()) {
      const item = wornBy(adventure, player).offhand;
      if (item) offhand.push([player.id, item]);
      if (isDown(adventure, player)) grudges.forgive(player.id);
    }
    const news = { offhand, lines: grudges.step(), aggro: grudges.aggro() } satisfies GuardNews, text = JSON.stringify(news);
    if (told.get(adventure) === text) return;
    told.set(adventure, text);
    adventure.news('guard', news as unknown as Note);
  },
};
