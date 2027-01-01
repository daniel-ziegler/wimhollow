// The Silver Wand. A sweep sends a wave of light ahead, which goes through everyone and hurts enemies. Then its holder draws it far back, and sends a much larger one.
// With a Life Pendant attached, the light also heals the friends it meets, and the large one gives them the glow.
// It is of the second tier, see tiers.ts. Its numbers are WAVES_OF_LIGHT in healing.ts.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { twiceOf } from './way-numbers';
import { alongLine, BROKEN, CASTS, enemiesNear, grandOf, healthOf, isDown, moveIn, STRUCK, weaponOf, wield, type Foe } from './combat';
import { kindles } from './embers';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { balmOnHit, CAST, glow, heal, HEALED, livens, mendsWith, neediest, lightAt, lightTakes, WAVED, WAVES_OF_LIGHT } from './healing';
import { Imps, type Imp } from './imps';
import { meets, metOf } from './meeting';
import { tellTier } from './tier-news';
import { dealsAs } from './sources';

/** On its way. ms: for how long. was: how far its front had come a step ago. nth: which of the two it is. */
interface Light { by: Player; x: number; z: number; dir: number; ms: number; was: number; far: number; big: number; nth: number; heals: number; damage: number; /** How old the enemies are that whoever sent it sees. */ behind: number; met: Set<Player | Imp | Foe>; /** It hit an enemy before. */ struck?: boolean }
const lights = new WeakMap<Adventure, Light[]>();
const lightsIn = (adventure: Adventure) => lights.get(adventure) ?? lights.set(adventure, []).get(adventure)!;
/** Each browser shows a hit in the picture in which the drawn front touches whoever it is (client/view/touch.ts). These two only make sure that the answer is there by then, also with a slow connection, so they don't change how a hit feels. In milliseconds. EARLY: so much sooner it sets off here than on the screen. AHEAD: so far its hitting front then runs ahead of the drawn one. That one ends where the drawn one does, so it reaches no further. */
const EARLY = 60, AHEAD = 45;
/** What hasn't left the staff yet. */
const waiting = new WeakMap<Adventure, { by: Player; at: number; run: (since: number) => void }[]>();
const waitingIn = (adventure: Adventure) => waiting.get(adventure) ?? waiting.set(adventure, []).get(adventure)!;
const LAST = WAVES_OF_LIGHT.length - 1;
const might = (adventure: Adventure, by: Player) => { const piece = buildOf(adventure, by).slots.weapon; return (piece?.stronger ?? 1) * twiceOf(piece?.twice); };

/** Without a mouse: to the friend who needs it most, or else to the nearest enemy, or straight ahead. */
function ahead(adventure: Adventure, player: Player, reach: number): number {
  const friend = mendsWith(buildOf(adventure, player).slots.weapon) ? neediest(adventure, player, reach, [player]) : undefined, needs = friend && healthOf(adventure, friend), to = needs && needs.health < needs.most ? friend : enemiesNear(adventure, player, reach)[0] ?? friend;
  return to && gap(to, player) > 0.05 ? Math.atan2(to.x - player.x, to.z - player.z) : player.facing;
}
CASTS.cloud_staff = (adventure, player, at, quick, _dir, move, into, { late, behind }) => {
  const { bigger = 1, element = null } = buildOf(adventure, player).slots.weapon ?? {}, grand = grandOf(adventure, player), big = bigger * grand.reach, power = might(adventure, player) * grand.power, later = (ms: number, run: (since: number) => void) => waitingIn(adventure).push({ by: player, at: adventure.now + ms / quick - late - EARLY, run });
  later(moveIn('cloud_staff', move, grand.finale).contact - into, since => {
    const { x, z } = player, own = WAVES_OF_LIGHT[move]!, far = own.reach * big, dir = at && gap(at, player) > 0.2 ? Math.atan2(at.x - x, at.z - z) : ahead(adventure, player, far);
    lightsIn(adventure).push({ by: player, x, z, dir, ms: since, was: 0, behind, far, big, nth: move, heals: own.heals * power, damage: own.damage * power, met: new Set([player]) });
    tellTier(adventure, { t: 'wave', by: player.id, x: round(x), z: round(z), dir: round(dir), far: round(far), big: round(big), element, nth: move });
    for (const heard of WAVED) heard(adventure, { player, dir, damage: Math.round(own.damage * power * glowOf(adventure, player) * 10) / 10, move });
    kindles(adventure, player, move);
    if (move === LAST) for (const heard of CAST) heard(adventure, player, dir);
  });
};
BROKEN.push((adventure, player) => { const all = waitingIn(adventure), left = all.filter(w => w.by !== player); waiting.set(adventure, left); return left.length < all.length; });
/** Whether the light, which got from its middle as far as `to`, touches a body there. */
function touches({ x, z, dir, big, nth, was, far }: Light, to: number, who: { x: number; z: number }, body: number) {
  const { on, off } = alongLine(who.x - x, who.z - z, dir), wide = wideAt(nth, to) * big;
  // Its sides hang back as they are drawn, and at its end it is all there. The part of a body nearest its middle is met first.
  const front = to >= far - 1e-6 ? to : to - WAVES_OF_LIGHT[nth]!.hangs * wide * Math.min(1, Math.max(0, off - body) / wide) ** 2;
  return on - body <= front && on + body >= 0.1 && on + body >= Math.min(was, to - 1.6) && off <= wide + body;
}
/** How far a wave reaches to each side, once it is so far out. */
export const wideAt = (nth: number, far: number) => { const { wide, reach } = WAVES_OF_LIGHT[nth]!; return wide[0] + (wide[1] - wide[0]) * Math.min(1, far / reach); };

function shine(adventure: Adventure, light: Light, to: number) {
  const { by, x, z, nth, met } = light, piece = buildOf(adventure, by).slots.weapon, mends = mendsWith(piece);
  if (mends) for (const friend of adventure.players.values()) {
    if (met.has(friend) || isDown(adventure, friend) || !touches(light, to, friend, 0.3)) continue;
    met.add(friend);
    meets(adventure, by, `wand ${nth}`, { person: friend.id }, () => {
      const much = heal(adventure, by, friend, light.heals, 'staff', piece);
      for (const heard of HEALED) heard(adventure, { player: by, friend, much, pulse: nth });
      if (livens(piece) && nth === LAST) glow(adventure, by, friend);
      if (piece?.mends) balmOnHit(adventure, by, friend);
    });
  }
  for (const who of enemiesNear(adventure, { x, z }, light.far + 1.5)) {
    if (met.has(who) || !touches(light, to, 'trail' in who ? Imps.seenBy(who, by.id, adventure.now - light.behind) : who, 'radius' in who ? who.radius : 0.3)) continue;
    meets(adventure, by, `wand ${nth}`, metOf(who), () => {
      // A little of the life that a wave takes comes back to whoever sent it.
      if (livens(piece) && !light.struck) heal(adventure, by, by, WAVES_OF_LIGHT[nth]!.back * might(adventure, by), 'staff', piece);
      met.add(who); light.struck = true;
      const { dir } = light, damage = Math.round(light.damage * glowOf(adventure, by) * 10) / 10;
      dealsAs('swing', () => { wield(adventure, by, who, dir, { damage, stagger: moveIn('cloud_staff', nth).stagger, push: 0, still: true, light: nth === LAST ? 'last' : 'light' }); });
      for (const heard of STRUCK) heard(adventure, { player: by, who, damage, dir, move: nth });
    });
  }
}
/** Someone left. */
export function clearLights(adventure: Adventure, player: Player) {
  lights.set(adventure, lightsIn(adventure).filter(l => l.by !== player)); waiting.set(adventure, waitingIn(adventure).filter(w => w.by !== player));
}
export function stepLights(adventure: Adventure) {
  const holds = (by: Player) => !isDown(adventure, by) && weaponOf(wornBy(adventure, by)) === 'cloud_staff', soon = waitingIn(adventure), all = lightsIn(adventure);
  for (const w of soon.filter(o => adventure.now >= o.at - 1)) { soon.splice(soon.indexOf(w), 1); if (holds(w.by)) w.run(Math.max(0, adventure.now - w.at)); }
  for (const light of [...all]) {
    const to = lightAt(light.far, (light.ms += STEP_MS) + AHEAD);
    if (holds(light.by)) shine(adventure, light, to);
    light.was = to;
    if (light.ms >= lightTakes(light.far)) all.splice(all.indexOf(light), 1);
  }
}
