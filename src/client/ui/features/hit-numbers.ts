// Counts what each hit does and who still stands, for pages made for trying something in a fight. The numbers over the enemies are in damage.ts.
import { clearingOf } from '../../../rules/features/offhands-try';
import { fightOf } from '../../fight';
import type { App } from './screen';

/** struck: also told how much each hit did. */
export function hitNumbers(app: App, struck?: (much: number, now: number) => void) {
  const fight = fightOf(app.game), { map } = app.game.land, clearing = map.mantis ? clearingOf(map) : null;
  /** What each enemy's health was, to know what a hit took. */
  const seen = new Map<number, { hp: number; sum: number; at: number }>();
  return {
    clear() { seen.clear(); },
    /** Returns how many enemies stand in the clearing, and how many are beaten. */
    frame(now: number) {
      let left = 0, beaten = 0;
      for (const imp of fight.imps.values()) {
        const last = seen.get(imp.id);
        // Those that live elsewhere are not part of it.
        if (clearing && Math.hypot(imp.x - clearing.x, imp.z - clearing.z) > 16) continue;
        if (imp.state === 'dead') beaten++; else left++;
        if (!last) { seen.set(imp.id, { hp: imp.hp, sum: 0, at: now }); continue; }
        if (imp.hp < last.hp) { if (!last.sum) last.at = now; last.sum += last.hp - imp.hp; }
        last.hp = imp.hp;
        // What lands together counts as one.
        if (last.sum && now - last.at > 90) { struck?.(last.sum, last.at); last.sum = 0; }
      }
      return { left, beaten };
    },
  };
}
