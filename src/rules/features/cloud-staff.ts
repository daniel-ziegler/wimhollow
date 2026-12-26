// The Sunrise Staff first sends two chimes, which fly to a friend or an enemy and jump on from one to the next: friends are healed, enemies are hurt.
// Then a small sun comes up over a spot. Three times it heals everyone in its light, and hurts the enemies there a little. It stays where it is, so people have to stand together.
// It is of the second tier, see tiers.ts. Its numbers are CHIME and CLOUD in healing.ts.
import type { Adventure } from '../adventure';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { CASTS, enemiesNear, foesIn, healthOf, impsIn, isDown, moveIn, STRUCK, WEAPONS, weaponOf, zap, type Foe } from './combat';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { balmOnHit, CAST, CHIME, CLOUD, glow, heal, HEALED, neediest } from './healing';
import type { Imp } from './imps';
import { tellTier } from './tier-news';

interface Cloud { by: Player; x: number; z: number; wide: number; pulses: { at: number; heals: number; nth: number }[] }
const clouds = new WeakMap<Adventure, Cloud[]>();
const cloudsIn = (adventure: Adventure) => clouds.get(adventure) ?? clouds.set(adventure, []).get(adventure)!;

type Enemy = Imp | Foe;
/** On its way to somebody. nth: which of the two. */
interface Chime { by: Player; to: { friend: Player } | { foe: Enemy }; at: number; nth: number; met: Set<Player | Enemy> }
const chimes = new WeakMap<Adventure, Chime[]>();
const chimesIn = (adventure: Adventure) => chimes.get(adventure) ?? chimes.set(adventure, []).get(adventure)!;
/** Chimes that haven't left the staff yet. */
const waiting = new WeakMap<Adventure, { by: Player; at: number; run: () => void }[]>();
const waitingIn = (adventure: Adventure) => waiting.get(adventure) ?? waiting.set(adventure, []).get(adventure)!;
/** How many moves come before the sunrise, whose pulses are counted on from there. */
const CHIMES = WEAPONS.cloud_staff.moves.length - 1;
const spotOf = (to: Chime['to']) => ('friend' in to ? to.friend : to.foe);
const might = (adventure: Adventure, by: Player) => { const piece = buildOf(adventure, by).slots.weapon; return (piece?.stronger ?? 1) * (piece?.twice ? 1.5 : 1); };

/** Whoever it goes to next from here: friends who need it first, then enemies, and then any friend. */
function nextFor(adventure: Adventure, from: { x: number; z: number }, met: ReadonlySet<Player | Enemy>, near: number): Chime['to'] | null {
  const share = (p: Player) => { const { health, most } = healthOf(adventure, p); return health / most; };
  const friend = [...adventure.players.values()].filter(p => !met.has(p) && !isDown(adventure, p) && gap(p, from) <= near).sort((a, b) => share(a) - share(b))[0];
  if (friend && share(friend) < 1) return { friend };
  const foe = enemiesNear(adventure, from, near).find(o => !met.has(o));
  return foe ? { foe } : friend ? { friend } : null;
}
function fly(adventure: Adventure, by: Player, from: { x: number; z: number }, to: Chime['to'], nth: number, met: Chime['met']) {
  const spot = spotOf(to), ms = Math.max(60, gap(from, spot) / CHIME.speed * 1000);
  met.add(spot);
  chimesIn(adventure).push({ by, to, at: adventure.now + ms, nth, met });
  tellTier(adventure, { t: 'chime', by: by.id, element: buildOf(adventure, by).slots.weapon?.element ?? null, x: round(from.x), z: round(from.z), to: [round(spot.x), round(spot.z)], ms: Math.round(ms), foe: 'foe' in to });
}
function arrive(adventure: Adventure, { by, to, nth, met }: Chime) {
  const piece = buildOf(adventure, by).slots.weapon, spot = spotOf(to);
  if (piece?.item !== 'cloud_staff') return;
  if ('friend' in to) {
    if (!isDown(adventure, to.friend)) {
      const much = heal(adventure, by, to.friend, CHIME.heals * might(adventure, by) * (to.friend === by ? CLOUD.self : 1), 'staff', piece);
      for (const heard of HEALED) heard(adventure, { player: by, friend: to.friend, much, pulse: nth });
    }
  } else if ('kind' in to.foe ? impsIn(adventure).has(to.foe.id) && to.foe.hp > 0 : foesIn(adventure).has(to.foe)) {
    const dir = Math.atan2(spot.x - by.x, spot.z - by.z), damage = Math.round(CHIME.damage * might(adventure, by) * glowOf(adventure, by) * 10) / 10;
    zap(adventure, by, to.foe, dir, { damage, stagger: 3, push: 0, still: true });
    for (const heard of STRUCK) heard(adventure, { player: by, who: to.foe, damage, dir, move: nth });
  }
  const next = met.size < CHIME.most ? nextFor(adventure, spot, met, CHIME.hop) : null;
  if (next) fly(adventure, by, { x: spot.x, z: spot.z }, next, nth, met);
}

CASTS.cloud_staff = (adventure, player, at, quick, _dir, move) => {
  const { bigger = 1, element = null } = buildOf(adventure, player).slots.weapon ?? {}, reach = CLOUD.reach * bigger;
  if (move < CHIMES) {
    waitingIn(adventure).push({ by: player, at: adventure.now + moveIn('cloud_staff', move).contact / quick, run: () => {
      // To whoever the mouse is on, or whoever is near. Whoever holds the staff only gets it if nobody else is there.
      const others = new Set([player]), to = (at && gap(at, player) <= reach + CHIME.aim ? nextFor(adventure, at, others, CHIME.aim) : null) ?? nextFor(adventure, player, others, reach) ?? { friend: player };
      fly(adventure, player, { x: player.x, z: player.z }, to, move, new Set());
    } });
    return;
  }
  const wide = CLOUD.wide * bigger, { health, most } = healthOf(adventure, player);
  // Without a mouse it goes to the friend who needs it most, or to an enemy if nobody does.
  const friend = at ? null : neediest(adventure, player, reach, [player]), spot = at ?? friend ?? (health < most ? player : enemiesNear(adventure, player, reach)[0] ?? player);
  const away = gap(player, spot), part = away > reach ? reach / away : 1, x = player.x + (spot.x - player.x) * part, z = player.z + (spot.z - player.z) * part;
  cloudsIn(adventure).push({ by: player, x, z, wide, pulses: CLOUD.pulses.map((p, nth) => ({ at: adventure.now + p.at / quick, heals: p.heals, nth })) });
  tellTier(adventure, { t: 'sunrise', by: player.id, x: round(x), z: round(z), wide: round(wide), element, pulses: CLOUD.pulses.map(p => Math.round(p.at / quick)), ms: Math.round(moveIn('cloud_staff', move).time / quick) });
};
function rain(adventure: Adventure, { by, x, z, wide }: Cloud, heals: number, nth: number) {
  const piece = buildOf(adventure, by).slots.weapon, power = (piece?.stronger ?? 1) * (piece?.twice ? 1.5 : 1), last = nth === CLOUD.pulses.length - 1;
  const below = [...adventure.players.values()].filter(p => !isDown(adventure, p) && gap(p, { x, z }) <= wide + 0.2);
  below.forEach((friend, i) => {
    const much = heal(adventure, by, friend, heals * power * (friend === by ? CLOUD.self : 1), 'staff', piece);
    // What fire and lightning do around a friend happens once, however many stand there.
    if (!i || piece?.element === 'life') for (const heard of HEALED) heard(adventure, { player: by, friend, much, pulse: nth + CHIMES });
    if (last) glow(adventure, by, friend);
  });
  if (piece?.mends && below.length) balmOnHit(adventure, by, { x, z });
  const damage = Math.round(CLOUD.damage * power * glowOf(adventure, by) * 10) / 10;
  for (const who of enemiesNear(adventure, { x, z }, wide)) {
    const dir = Math.atan2(who.x - x, who.z - z);
    zap(adventure, by, who, dir, { damage, stagger: 1, push: 0, still: true });
    for (const heard of STRUCK) heard(adventure, { player: by, who, damage, dir, move: nth + CHIMES });
  }
  if (last) for (const heard of CAST) heard(adventure, by, Math.atan2(x - by.x, z - by.z));
}
/** Someone left. */
export function clearClouds(adventure: Adventure, player: Player) {
  clouds.set(adventure, cloudsIn(adventure).filter(c => c.by !== player)); waiting.set(adventure, waitingIn(adventure).filter(w => w.by !== player));
  chimes.set(adventure, chimesIn(adventure).filter(c => c.by !== player && !('friend' in c.to && c.to.friend === player)));
}
export function stepClouds(adventure: Adventure) {
  const soon = waitingIn(adventure), flying = chimesIn(adventure);
  for (const w of soon.filter(o => adventure.now >= o.at - 1)) { soon.splice(soon.indexOf(w), 1); if (!isDown(adventure, w.by) && weaponOf(wornBy(adventure, w.by)) === 'cloud_staff') w.run(); }
  for (const c of flying.filter(o => adventure.now >= o.at - 1)) { flying.splice(flying.indexOf(c), 1); arrive(adventure, c); }
  const all = cloudsIn(adventure);
  for (const cloud of [...all]) {
    while (cloud.pulses[0] && cloud.pulses[0].at <= adventure.now + 1) { const { heals, nth } = cloud.pulses.shift()!; rain(adventure, cloud, heals, nth); }
    if (!cloud.pulses.length) all.splice(all.indexOf(cloud), 1);
  }
}
