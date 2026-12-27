// The Silver Staff has life in it. Two sweeps each send a wave of light ahead, which goes through everyone: friends are healed, enemies are hurt.
// Then its holder plants it in the ground, and three rings of the same light run out all around. The last one also gives the glow.
// It is of the second tier, see tiers.ts. Its numbers are WAVE and RINGS in healing.ts.
import type { Adventure } from '../adventure';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { CASTS, enemiesNear, healthOf, isDown, moveIn, STRUCK, WEAPONS, weaponOf, zap, type Foe } from './combat';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { balmOnHit, CAST, glow, heal, HEALED, neediest, RINGS, WAVE } from './healing';
import type { Imp } from './imps';
import { tellTier } from './tier-news';

/** On its way. dir: null for a ring. at: how far it got, in tiles. nth: which pulse of the whole combo it is. */
interface Light { by: Player; x: number; z: number; dir: number | null; at: number; far: number; big: number; nth: number; heals: number; damage: number; met: Set<Player | Imp | Foe>; /** It healed a friend before, or hit an enemy. */ healed?: boolean; struck?: boolean }
const lights = new WeakMap<Adventure, Light[]>();
const lightsIn = (adventure: Adventure) => lights.get(adventure) ?? lights.set(adventure, []).get(adventure)!;
/** What hasn't left the staff yet. */
const waiting = new WeakMap<Adventure, { by: Player; at: number; run: () => void }[]>();
const waitingIn = (adventure: Adventure) => waiting.get(adventure) ?? waiting.set(adventure, []).get(adventure)!;
/** How many moves come before the rings, which are counted on from there. */
const SWEEPS = WEAPONS.cloud_staff.moves.length - 1, LAST = SWEEPS + RINGS.pulses.length - 1;
const might = (adventure: Adventure, by: Player) => { const piece = buildOf(adventure, by).slots.weapon; return (piece?.stronger ?? 1) * (piece?.twice ? 1.5 : 1); };

/** Without a mouse: to the friend who needs it most, or else to the nearest enemy, or straight ahead. */
function ahead(adventure: Adventure, player: Player, reach: number): number {
  const friend = neediest(adventure, player, reach, [player]), needs = friend && healthOf(adventure, friend), to = needs && needs.health < needs.most ? friend : enemiesNear(adventure, player, reach)[0] ?? friend;
  return to && gap(to, player) > 0.05 ? Math.atan2(to.x - player.x, to.z - player.z) : player.facing;
}
CASTS.cloud_staff = (adventure, player, at, quick, _dir, move) => {
  const { bigger: big = 1, element = null } = buildOf(adventure, player).slots.weapon ?? {}, power = might(adventure, player), later = (ms: number, run: () => void) => waitingIn(adventure).push({ by: player, at: adventure.now + ms / quick, run });
  if (move < SWEEPS) {
    later(moveIn('cloud_staff', move).contact, () => {
      const { x, z } = player, far = WAVE.reach * big, dir = at && gap(at, player) > 0.2 ? Math.atan2(at.x - x, at.z - z) : ahead(adventure, player, far);
      lightsIn(adventure).push({ by: player, x, z, dir, at: 0, far, big, nth: move, heals: WAVE.heals * power, damage: WAVE.damage * power, met: new Set([player]) });
      tellTier(adventure, { t: 'wave', by: player.id, x: round(x), z: round(z), dir: round(dir), far: round(far), big: round(big), element, nth: move });
    });
    return;
  }
  RINGS.pulses.forEach((pulse, i) => later(pulse.at, () => {
    const { x, z } = player, far = RINGS.wide * big, nth = SWEEPS + i;
    lightsIn(adventure).push({ by: player, x, z, dir: null, at: 0, far, big, nth, heals: pulse.heals * power, damage: RINGS.damage * power, met: new Set() });
    tellTier(adventure, { t: 'wave', by: player.id, x: round(x), z: round(z), dir: null, far: round(far), big: round(big), element, nth });
    if (nth === LAST) for (const heard of CAST) heard(adventure, player, player.facing);
  }));
};
/** Whether the light, which got from its middle as far as `to`, touches a body there. */
function touches({ x, z, dir, big }: Light, to: number, who: { x: number; z: number }, body: number) {
  const dx = who.x - x, dz = who.z - z;
  if (dir === null) return Math.hypot(dx, dz) - body <= to;
  const on = dx * Math.sin(dir) + dz * Math.cos(dir);
  // Its sides hang back a little.
  return on - body <= to && on + body >= Math.min(WAVE.from, to) - 0.3 && on + body >= to - 1.6 && Math.abs(dx * Math.cos(dir) - dz * Math.sin(dir)) <= wideAt(to) * big + body;
}
/** How far a wave reaches to each side, once it is so far out. */
export const wideAt = (far: number) => WAVE.wide[0] + (WAVE.wide[1] - WAVE.wide[0]) * Math.min(1, far / WAVE.reach);

function shine(adventure: Adventure, light: Light, to: number) {
  const { by, x, z, nth, met } = light, piece = buildOf(adventure, by).slots.weapon;
  for (const friend of adventure.players.values()) {
    if (met.has(friend) || isDown(adventure, friend) || !touches(light, to, friend, 0.3)) continue;
    met.add(friend);
    const much = heal(adventure, by, friend, light.heals * (friend === by ? RINGS.self : 1), 'staff', piece);
    // What fire and lightning do around a friend happens once for each light, however many it goes through.
    if (!light.healed || piece?.element === 'life') for (const heard of HEALED) heard(adventure, { player: by, friend, much, pulse: nth });
    if (nth === LAST) glow(adventure, by, friend);
    light.healed = true;
    if (piece?.mends) balmOnHit(adventure, by, friend);
  }
  for (const who of enemiesNear(adventure, { x, z }, light.far + 1.5)) {
    if (met.has(who) || !touches(light, to, who, 'radius' in who ? who.radius : 0.3)) continue;
    // A little of the life that a wave takes comes back to whoever sent it.
    if (light.dir !== null && !light.struck) heal(adventure, by, by, WAVE.back * might(adventure, by), 'staff', piece);
    met.add(who); light.struck = true;
    const dir = light.dir ?? Math.atan2(who.x - x, who.z - z), damage = Math.round(light.damage * glowOf(adventure, by) * 10) / 10;
    zap(adventure, by, who, dir, { damage, stagger: 4, push: 0, still: true });
    for (const heard of STRUCK) heard(adventure, { player: by, who, damage, dir, move: nth });
  }
}
/** Someone left. */
export function clearLights(adventure: Adventure, player: Player) {
  lights.set(adventure, lightsIn(adventure).filter(l => l.by !== player)); waiting.set(adventure, waitingIn(adventure).filter(w => w.by !== player));
}
export function stepLights(adventure: Adventure) {
  const holds = (by: Player) => !isDown(adventure, by) && weaponOf(wornBy(adventure, by)) === 'cloud_staff', soon = waitingIn(adventure), all = lightsIn(adventure);
  for (const w of soon.filter(o => adventure.now >= o.at - 1)) { soon.splice(soon.indexOf(w), 1); if (holds(w.by)) w.run(); }
  for (const light of [...all]) {
    const to = Math.min(light.far, light.at + WAVE.speed / 20);
    if (holds(light.by)) shine(adventure, light, to);
    light.at = to;
    if (to >= light.far) all.splice(all.indexOf(light), 1);
  }
}
