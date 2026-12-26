// The Storm Staff hurts from afar with lightning. Three quick bolts hit at once and jump on from one enemy to the next, and then lightning comes down from the sky on everyone around the spot you aim at.
// It is of the second tier, see tiers.ts. A Lightning Pendant isn't needed for any of it, and adds its own jumps.
import type { Adventure } from '../adventure';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { alongLine, CASTS, enemiesNear, isDown, moveIn, STRUCK, SWUNG, WEAPONS, weaponOf, zap, type Foe } from './combat';
import { wornBy } from './gear';
import { glowOf } from './glow';
import type { Imp } from './imps';
import { tellTier } from './tier-news';

/** Distances in tiles. A bolt jumps to so many more, `hop` at the furthest, with `part` of the damage each time. aim: the mouse picks whoever is this near to where it points. line: or it hits whoever is this close to its way, and without a mouse `wide` more for each tile ahead. sky: how far around the spot the last one hits, and what everyone but the first gets of its damage. */
export const STORM = { jumps: 2, hop: 3.2, part: 0.6, aim: 1.2, line: 0.6, wide: 0.45, sky: { wide: 1.7, part: 0.7 } } as const;
const LAST = WEAPONS.storm_staff.moves.length - 1;

type Enemy = Imp | Foe;
const waiting = new WeakMap<Adventure, { by: Player; at: number; run: () => void }[]>();
const waitingIn = (adventure: Adventure) => waiting.get(adventure) ?? waiting.set(adventure, []).get(adventure)!;

/** Whether trunks or walls stand between two spots. */
function covered({ land }: Adventure, from: { x: number; z: number }, to: { x: number; z: number }) {
  const all = gap(from, to);
  for (let on = 0.4; on < all - 0.4; on += 0.15) if (land.stopsShot(from.x + (to.x - from.x) * on / all, from.z + (to.z - from.z) * on / all, 0.06)) return true;
  return false;
}
function hurt(adventure: Adventure, player: Player, who: Enemy, dir: number, damage: number, move: number, stagger: number, push: number) {
  zap(adventure, player, who, dir, { damage, stagger, push, ...(!push && { still: true }) });
  for (const heard of STRUCK) heard(adventure, { player, who, damage, dir, move });
}

CASTS.storm_staff = (adventure, player, at, quick, dir, move) => {
  waitingIn(adventure).push({ by: player, at: adventure.now + moveIn('storm_staff', move).contact / quick, run: () => {
    const piece = buildOf(adventure, player).slots.weapon, reach = WEAPONS.storm_staff.reach * (piece?.bigger ?? 1), { damage: full, stagger, push } = moveIn('storm_staff', move);
    const damage = round(full * (piece?.stronger ?? 1) * (piece?.twice ? 1.5 : 1) * glowOf(adventure, player)), sees = (who: { x: number; z: number }) => !covered(adventure, player, who);
    // Where it is aimed, but no further than it reaches.
    const aimed = at ?? { x: player.x + Math.sin(dir) * reach, z: player.z + Math.cos(dir) * reach }, away = gap(player, aimed), part = Math.min(1, reach / (away || 1)), spot = { x: player.x + (aimed.x - player.x) * part, z: player.z + (aimed.z - player.z) * part };
    const inLine = () => enemiesNear(adventure, player, at ? Math.min(away, reach) : reach).find(who => { const { on, off } = alongLine(who.x - player.x, who.z - player.z, dir); return on > 0 && off < (at ? STORM.line : Math.max(STORM.line, on * STORM.wide)) && sees(who); });
    // Whoever the mouse is on, or else the nearest on the way there. Without a mouse, whoever is ahead of them.
    const first = at && enemiesNear(adventure, spot, STORM.aim).find(sees) || inLine() || null, base = { by: player.id, x: round(player.x), z: round(player.z) }, element = piece?.element ?? null;
    if (move === LAST) {
      const { wide: usual, part: rest } = STORM.sky, wide = usual * (piece?.bigger ?? 1), middle = first ?? spot;
      tellTier(adventure, { ...base, t: 'thunder', to: [round(middle.x), round(middle.z)], wide: round(wide), element });
      for (const who of enemiesNear(adventure, middle, wide)) hurt(adventure, player, who, who === first ? dir : Math.atan2(who.x - middle.x, who.z - middle.z), round(damage * (who === first ? 1 : rest)), move, stagger, push);
    } else {
      const met: Enemy[] = first ? [first] : [];
      while (met.length && met.length <= STORM.jumps) { const next = enemiesNear(adventure, met.at(-1)!, STORM.hop).find(o => !met.includes(o)); if (!next) break; met.push(next); }
      let far = 0.4;
      // Into thin air it goes as far as it can.
      if (!first) while (far < Math.min(away, reach) && !adventure.land.stopsShot(player.x + Math.sin(dir) * (far + 0.1), player.z + Math.cos(dir) * (far + 0.1), 0.06)) far += 0.1;
      const path = first ? met : [{ x: player.x + Math.sin(dir) * far, z: player.z + Math.cos(dir) * far }];
      tellTier(adventure, { ...base, t: 'bolt', path: path.map(p => [round(p.x), round(p.z)] as const), hits: !!first, element });
      met.forEach((who, i) => { const from = met[i - 1] ?? player; hurt(adventure, player, who, Math.atan2(who.x - from.x, who.z - from.z), round(damage * STORM.part ** i), move, stagger, 0); });
    }
    for (const heard of SWUNG) heard(adventure, { player, damage, dir, move });
  } });
};
export function stepStorm(adventure: Adventure) {
  const soon = waitingIn(adventure);
  for (const w of soon.filter(o => adventure.now >= o.at - 1)) { soon.splice(soon.indexOf(w), 1); if (!isDown(adventure, w.by) && weaponOf(wornBy(adventure, w.by)) === 'storm_staff') w.run(); }
}
/** Someone left. */
export const clearStorm = (adventure: Adventure, player: Player) => { waiting.set(adventure, waitingIn(adventure).filter(w => w.by !== player)); };
