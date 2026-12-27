// How much each hit does, over whoever was hit. Only for pages made for trying something in a fight.
import './weapons-try.css';
import { clearingOf } from '../../../rules/features/offhands-try';
import { fightOf } from '../../fight';
import type { App } from './screen';

/** struck: also told how much each hit did. */
export function hitNumbers(app: App, struck?: (much: number, now: number) => void) {
  const fight = fightOf(app.game), { map } = app.game.land, clearing = map.mantis ? clearingOf(map) : null;
  /** What each enemy's health was, to show what a hit took. */
  const seen = new Map<number, { hp: number; sum: number; at: number }>();
  const show = (id: number, much: number) => {
    const imp = fight.imps.get(id); if (!imp) return;
    const word = document.createElement('div'), at = app.onScreen({ x: imp.x, y: 1.5, z: imp.z });
    word.className = much >= 15 ? 'offhand-hit big' : 'offhand-hit'; word.textContent = String(Math.round(much * 10) / 10);
    word.style.left = `${at.x + (id % 3 - 1) * 9}px`; word.style.top = `${at.y}px`;
    document.getElementById('hud')!.append(word); setTimeout(() => word.remove(), 900);
  };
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
        if (last.sum && now - last.at > 90) { show(imp.id, last.sum); struck?.(last.sum, last.at); last.sum = 0; }
      }
      return { left, beaten };
    },
  };
}
