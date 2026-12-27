// The Silver Staff is a battle staff for both hands. It is swung and twirled, and the right mouse button jabs with the sharp point at its back end. With a pendant attached, a ray of that element leaves the point instead.
// The longer the button is held, the harder either hits. The jab also gets further, and the ray goes on to more enemies.
// It is of the second tier, see tiers.ts. Its blows are in WEAPONS in combat.ts. Like every weapon it has no element of its own: a pendant gives it one, and only then there is a ray. It was the Silver Storm Staff once, so it is still `storm_staff` in saves and in the code.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { clamp, far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import type { SlotBuild } from './build';
import { alongLine, cutShort, enemiesNear, isDown, special, STRUCK, SWUNG, WEAPONS, weaponOf, zap, type Foe } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import type { Imp } from './imps';
import { tellTier } from './tier-news';

/** Distances in tiles, times in milliseconds.
 * quick: the damage of a press that isn't held. held: from so long on it counts as held. Its damage grows from the first number to the second in `full`, and it jumps on to one more enemy with every part of that, up to `jumps`.
 * hop: how far it jumps, and part: what everyone after the first gets. aim: the mouse picks whoever is this near to where it points. line: or it hits whoever is this close to its way, more the longer it was charged, and without a mouse `wide` more for each tile ahead. body: how wide enemies are, because it never goes through one on its way to another. */
export const STORM = {
  wait: 1500, quick: 30, held: 300, full: 3000, damage: [30, 50], jumps: 5, reach: 9.5, hop: 3.6, part: 0.7, aim: 1.2, line: [0.6, 1.1], wide: 0.45, body: 0.4, stagger: [8, 45],
} as const;
/** The jab, from a quick press to a full charge: how far its point gets, how far to each side of its way it hits, and how far it throws whoever it hits. It goes through everyone there, and does the damage of the ray. */
export const JAB = { reach: [2.3, 3.1], wide: 0.45, push: [2.2, 6] } as const;
/** How far it is charged after so many milliseconds, from 0 to 1. */
export const chargeOf = (ms: number) => (ms < STORM.held ? 0 : clamp((ms - STORM.held) / (STORM.full - STORM.held)));
/** To how many more enemies it jumps then. */
export const jumpsOf = (charge: number) => Math.floor(charge * STORM.jumps + 1e-6);

type Enemy = Imp | Foe;
/** Since when someone holds the button. */
const holding = new WeakMap<Adventure, Map<Player, number>>();
const holdingIn = (adventure: Adventure) => holding.get(adventure) ?? holding.set(adventure, new Map()).get(adventure)!;
function letGo(adventure: Adventure, player: Player) {
  if (holdingIn(adventure).delete(player)) tellTier(adventure, { t: 'charge', by: player.id, x: round(player.x), z: round(player.z), on: false });
}

/** Whether trunks or walls stand between two spots. */
function covered({ land }: Adventure, from: { x: number; z: number }, to: { x: number; z: number }) {
  const all = gap(from, to);
  for (let on = 0.4; on < all - 0.4; on += 0.15) if (land.stopsShot(from.x + (to.x - from.x) * on / all, from.z + (to.z - from.z) * on / all, 0.06)) return true;
  return false;
}
/** Whether someone stands on the straight way between two spots. */
function inWay(who: Enemy, from: { x: number; z: number }, to: { x: number; z: number }) {
  const { on, off } = alongLine(who.x - from.x, who.z - from.z, Math.atan2(to.x - from.x, to.z - from.z));
  return on > 0 && on < gap(from, to) && off < ('radius' in who ? who.radius : STORM.body);
}
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * (piece.twice ? 1.5 : 1) * glowOf(adventure, player);

const blast: Ability = {
  wait: STORM.wait,
  use(adventure, player, { dir, at }, piece) {
    const since = holdingIn(adventure).get(player), charge = since === undefined ? 0 : chargeOf(adventure.now - since);
    holdingIn(adventure).delete(player);
    return special(adventure, player, dir, () => {
      const reach = STORM.reach * piece.bigger, sees = (who: { x: number; z: number }) => !covered(adventure, player, who);
      const damage = round((charge ? STORM.damage[0] + (STORM.damage[1] - STORM.damage[0]) * charge : STORM.quick) * might(adventure, player, piece)), stagger = STORM.stagger[0] + (STORM.stagger[1] - STORM.stagger[0]) * charge;
      if (!piece.element) {
        const far = (JAB.reach[0] + (JAB.reach[1] - JAB.reach[0]) * charge) * piece.bigger;
        const met = enemiesNear(adventure, player, far + 1.5).filter(who => { const { on, off } = alongLine(who.x - player.x, who.z - player.z, dir), body = 'radius' in who ? who.radius : 0.3; return on > -body && on - body <= far && off <= JAB.wide + body && sees(who); });
        tellTier(adventure, { t: 'jab', by: player.id, x: round(player.x), z: round(player.z), dir: round(dir), far: round(far), power: round(charge), hits: met.length });
        for (const who of met) {
          zap(adventure, player, who, dir, { damage, stagger, push: JAB.push[0] + (JAB.push[1] - JAB.push[0]) * charge });
          for (const heard of STRUCK) heard(adventure, { player, who, damage, dir, move: LAST });
        }
        for (const heard of SWUNG) heard(adventure, { player, damage, dir, move: SPECIAL });
        return;
      }
      const line = STORM.line[0] + (STORM.line[1] - STORM.line[0]) * charge;
      // Whoever the mouse is on, or else the nearest on the way there, and beyond.
      const inLine = () => enemiesNear(adventure, player, reach).find(who => { const { on, off } = alongLine(who.x - player.x, who.z - player.z, dir); return on > 0 && off < (at ? line : Math.max(line, on * STORM.wide)) && sees(who); });
      const meant = at && gap(player, at) <= reach && enemiesNear(adventure, at, STORM.aim).find(sees) || inLine() || null;
      // Whoever stands in front of that one is hit first.
      const first = meant && (enemiesNear(adventure, player, reach).find(who => who !== meant && inWay(who, player, meant) && sees(who)) ?? meant), met: Enemy[] = first ? [first] : [], jumps = jumpsOf(charge);
      while (met.length && met.length <= jumps) {
        // To the nearest, and rather not back through one that it hit already.
        const last = met.at(-1)!, all = enemiesNear(adventure, last, STORM.hop).filter(o => !met.includes(o)), next = all.find(o => !met.some(m => m !== last && inWay(m, last, o))) ?? all[0];
        if (!next) break;
        met.push(next);
      }
      // Into thin air it goes as far as it can.
      let far = 0.4;
      if (!first) while (far < reach && !adventure.land.stopsShot(player.x + Math.sin(dir) * (far + 0.1), player.z + Math.cos(dir) * (far + 0.1), 0.06)) far += 0.1;
      const path = first ? met : [{ x: player.x + Math.sin(dir) * far, z: player.z + Math.cos(dir) * far }];
      tellTier(adventure, { t: 'bolt', by: player.id, x: round(player.x), z: round(player.z), path: path.map(p => [round(p.x), round(p.z), 'kind' in p ? p.id : 0] as const), hits: !!first, power: round(charge) });
      met.forEach((who, i) => {
        const from = met[i - 1] ?? player, way = Math.atan2(who.x - from.x, who.z - from.z), each = round(damage * (i ? STORM.part : 1));
        zap(adventure, player, who, way, { damage: each, stagger, push: charge * 3, ...(!charge && { still: true }) });
        for (const heard of STRUCK) heard(adventure, { player, who, damage: each, dir: way, move: i ? 0 : LAST });
      });
      for (const heard of SWUNG) heard(adventure, { player, damage, dir, move: SPECIAL });
    });
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { storm_staff: blast });
const SPECIAL = WEAPONS.storm_staff.moves.length, LAST = SPECIAL - 1;

SWUNG.push((adventure, { player, move }) => {
  if (move === SPECIAL || weaponOf(wornBy(adventure, player)) !== 'storm_staff') return;
  // Nobody swings it and goes on charging it. A blow that was on its way already may still land.
  if (adventure.now - (holdingIn(adventure).get(player) ?? Infinity) > 400) letGo(adventure, player);
});

export const storm: Feature = {
  gear: true,
  left(adventure, player) { holdingIn(adventure).delete(player); },
  /** They began to hold the button, or gave it up. cut: that ended a swing. Letting go of it is the press itself, see `blast`. */
  ask(adventure, player, { hold, cut }) {
    if (hold === false) letGo(adventure, player);
    if (hold !== true || holdingIn(adventure).has(player) || isDown(adventure, player) || weaponOf(wornBy(adventure, player)) !== 'storm_staff') return;
    if (cut === true) cutShort(adventure, player);
    holdingIn(adventure).set(player, adventure.now);
    tellTier(adventure, { t: 'charge', by: player.id, x: round(player.x), z: round(player.z), on: true });
  },
  step(adventure) { for (const player of [...holdingIn(adventure).keys()]) if (isDown(adventure, player) || weaponOf(wornBy(adventure, player)) !== 'storm_staff') letGo(adventure, player); },
};
