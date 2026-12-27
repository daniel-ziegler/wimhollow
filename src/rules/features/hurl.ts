// The Silver Greatsword takes both hands, so the right mouse button belongs to it too: it is thrown, whirls away and comes back to whoever threw it, and cuts everyone on both ways.
// It is of the second tier, see tiers.ts. Its blows are in WEAPONS in combat.ts.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf } from './build';
import { enemiesNear, isDown, special, STRUCK, SWUNG, WEAPONS, zap, type Foe } from './combat';
import type { Feature } from './feature';
import { glowOf } from './glow';
import type { Imp } from './imps';
import { tellTier } from './tier-news';

/** Distances in tiles, times in milliseconds. out, stays, back: how long it is on its way, whirls on the spot at the end, and comes home. wide: how far around itself it cuts. */
export const HURL = { wait: 6000, far: 5.5, from: 0.6, wide: 1, out: 380, stays: 170, back: 430 } as const;
/** Where the blade is `ms` after it left the hand. The browser draws it with this too. */
export function bladeAt(start: { x: number; z: number; dir: number; far: number }, home: { x: number; z: number }, ms: number): { x: number; z: number } {
  const q = Math.min(1, ms / HURL.out), on = HURL.from + (start.far - HURL.from) * (1 - (1 - q) ** 2), x = start.x + Math.sin(start.dir) * on, z = start.z + Math.cos(start.dir) * on;
  const back = Math.max(0, Math.min(1, (ms - HURL.out - HURL.stays) / HURL.back)) ** 1.6;
  return { x: x + (home.x - x) * back, z: z + (home.z - z) * back };
}

interface Thrown { by: Player; x: number; z: number; dir: number; far: number; at: number; wide: number; damage: number; hit: Set<Imp | Foe>; returns: boolean; struck: boolean }
const blades = new WeakMap<Adventure, Thrown[]>();
const bladesIn = (adventure: Adventure) => blades.get(adventure) ?? blades.set(adventure, []).get(adventure)!;
const { special: throws, moves } = WEAPONS.frostfang, LAST = moves.length - 1;

const hurl: Ability = {
  wait: HURL.wait,
  use(adventure, player, { dir }, piece) {
    return special(adventure, player, dir, () => {
      const { land } = adventure, { x, z } = player, most = HURL.far * piece.bigger, wide = HURL.wide * piece.bigger;
      // Trunks and walls turn it back.
      let far: number = HURL.from;
      while (far < most && !land.stopsShot(x + Math.sin(dir) * (far + 0.1), z + Math.cos(dir) * (far + 0.1), 0.1)) far += 0.1;
      const damage = Math.round(throws.damage * piece.stronger * (piece.twice ? 1.5 : 1) * glowOf(adventure, player) * 10) / 10;
      bladesIn(adventure).push({ by: player, x, z, dir, far, at: adventure.now, wide, damage, hit: new Set(), returns: false, struck: false });
      tellTier(adventure, { t: 'hurl', by: player.id, x: round(x), z: round(z), dir: round(dir), far: round(far), wide: round(wide), element: piece.element });
      for (const heard of SWUNG) heard(adventure, { player, damage, dir, move: LAST });
    });
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { frostfang: hurl });

export const hurled: Feature = {
  gear: true,
  left(adventure, player) { blades.set(adventure, bladesIn(adventure).filter(b => b.by !== player)); },
  step(adventure) {
    const all = bladesIn(adventure);
    for (const blade of [...all]) {
      const { by, wide, damage, hit } = blade, ms = adventure.now - blade.at, at = bladeAt(blade, by, ms), over = ms >= HURL.out + HURL.stays + HURL.back;
      if (isDown(adventure, by) || buildOf(adventure, by).slots.weapon?.item !== 'frostfang') { all.splice(all.indexOf(blade), 1); continue; }
      // On its way back everyone can be hit once more.
      if (!blade.returns && ms >= HURL.out + HURL.stays) { blade.returns = true; hit.clear(); }
      for (const who of enemiesNear(adventure, at, wide)) {
        if (hit.has(who)) continue;
        hit.add(who);
        const dir = gap(at, who) > 0.1 ? Math.atan2(who.x - at.x, who.z - at.z) : blade.dir;
        zap(adventure, by, who, dir, { damage, stagger: throws.stagger, push: 0, still: true });
        for (const heard of STRUCK) heard(adventure, { player: by, who, damage, dir, move: blade.struck ? 0 : LAST });
        blade.struck = true;
      }
      if (over) all.splice(all.indexOf(blade), 1);
    }
  },
};
