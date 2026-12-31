// What the weapons of the second tier do on top of their blows. The last stab of the Silver Sword sends a feather of light ahead, and the last blow of the Silver Hammer sends out a ring.
// The Silver Greatsword's spin is in twirl.ts, the Birch Bow's arrows are in bow.ts, the Silver Wand is in cloud-staff.ts, the Silver Staff in storm-staff.ts, and the Silver Spear's dash in spear.ts. Its line and tip are in combat.ts. Their blows are in WEAPONS in combat.ts.
// In the code they have the names that they began with, because those are saved: moonsliver, frostfang, bellringer, ramhorn_bow, cloud_staff and edelweiss_spear. The Silver Staff came later.
import type { Adventure } from '../adventure';
import { round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { clearLights, stepLights } from './cloud-staff';
import { enemiesNear, isDown, STRUCK, stun, SWUNG, WEAPONS, wield, type Foe } from './combat';
import type { Feature } from './feature';
import { Imps, type Imp } from './imps';
import { kindOf } from './kinds';
import { tellTier } from './tier-news';
import { dealsAs } from './sources';

/** Distances in tiles, speeds in tiles for each second. past: so many tiles further it still hits, because its point runs on a little and bursts there. part: of the blow's damage, for everyone whom the blow itself didn't hit. wide: to each side. */
export const FEATHER = { from: 0.9, far: 5.5, past: 0.6, wide: 0.55, speed: 28, part: 0.6 };
/** It goes around the spot where the hammer came down. stuns: small enemies, for so many milliseconds. part: of the blow's damage, for everyone whom the blow itself didn't hit. */
export const TOLL = { far: 4.2, speed: 10, part: 0.6, stuns: 500 } as const;

interface Wave { by: Player; x: number; z: number; /** Null for one that goes all around. */ dir: number | null; at: number; far: number; wide: number; speed: number; damage: number; hit: Set<Imp | Foe>; /** So many milliseconds ago is what they see. */ behind: number }
const waves = new WeakMap<Adventure, Wave[]>();
const wavesIn = (adventure: Adventure) => waves.get(adventure) ?? waves.set(adventure, []).get(adventure)!;

/** Whom this swing hit so far. What it sends out is for everyone else. */
const struck = new WeakMap<Player, Set<Imp | Foe>>();
STRUCK.push((adventure, { player, who, dir, tip }) => {
  if (tip) tellTier(adventure, { t: 'tip', by: player.id, x: round(who.x), z: round(who.z), dir: round(dir) });
  (struck.get(player) ?? struck.set(player, new Set()).get(player)!).add(who);
});
SWUNG.push((adventure, { player, dir, damage, move, rang, behind = 0 }) => {
  const hit = struck.get(player) ?? new Set();
  struck.delete(player);
  const piece = buildOf(adventure, player).slots.weapon;
  if (!piece) return;
  const { land } = adventure, { item, bigger, element } = piece, base = { by: player.id, element };
  if (item === 'moonsliver' && !rang && move === WEAPONS.moonsliver.moves.length - 1) {
    const { x, z } = player, most = FEATHER.far * bigger, wide = FEATHER.wide * bigger, sin = Math.sin(dir), cos = Math.cos(dir);
    // Trunks and walls stop it.
    let hits: number = FEATHER.from;
    while (hits < most + FEATHER.past && !land.stopsShot(x + sin * (hits + 0.1), z + cos * (hits + 0.1), 0.1)) hits += 0.1;
    wavesIn(adventure).push({ by: player, x, z, dir, at: FEATHER.from, far: hits, wide, speed: FEATHER.speed, damage: round(damage * FEATHER.part), hit, behind });
    tellTier(adventure, { ...base, t: 'feather', x: round(x), z: round(z), dir: round(dir), far: round(Math.min(most, hits)), wide: round(wide) });
  }
  if (item === 'bellringer' && !rang && move === WEAPONS.bellringer.moves.length - 1) {
    const { ahead } = WEAPONS.bellringer.moves[2], x = player.x + Math.sin(dir) * ahead, z = player.z + Math.cos(dir) * ahead, far = TOLL.far * bigger, ring = { by: player, x, z, dir: null, at: 0, far, wide: 0, speed: TOLL.speed };
    wavesIn(adventure).push({ ...ring, damage: round(damage * TOLL.part), hit, behind: 0 });
    tellTier(adventure, { ...base, t: 'toll', x: round(x), z: round(z), far: round(far) });
  }
});

export const tiers: Feature = {
  gear: true,
  left(adventure, player) { waves.set(adventure, wavesIn(adventure).filter(w => w.by !== player)); clearLights(adventure, player); },
  step(adventure) {
    stepLights(adventure);
    const all = wavesIn(adventure);
    for (const wave of [...all]) {
      const { by, x, z, dir, wide, damage, hit, behind } = wave;
      const to = Math.min(wave.far, wave.at + wave.speed / 20);
      if (!isDown(adventure, by)) for (const who of enemiesNear(adventure, { x, z }, wave.far + 3)) {
        // The lance meets everyone where the player saw them and as wide as they are for any swing.
        const small = 'kind' in who, at = small && dir !== null ? Imps.seenBy(who, by.id, adventure.now - behind) : who, dx = at.x - x, dz = at.z - z, body = !small ? who.radius : dir === null ? 0.3 : kindOf(who).target;
        if (hit.has(who)) continue;
        if (dir === null) { if (Math.hypot(dx, dz) - body > to) continue; }
        else {
          const on = dx * Math.sin(dir) + dz * Math.cos(dir);
          if (on - body > to || on + body < FEATHER.from || Math.abs(dx * Math.cos(dir) - dz * Math.sin(dir)) > wide + body) continue;
        }
        hit.add(who);
        if (dir === null) stun(adventure, who, TOLL.stuns * (buildOf(adventure, by).slots.weapon?.efficacy ?? 1));
        dealsAs('swing', () => { wield(adventure, by, who, dir ?? Math.atan2(dx, dz), { damage, stagger: 6, push: 0, still: true }); });
      }
      wave.at = to;
      if (to >= wave.far) all.splice(all.indexOf(wave), 1);
    }
  },
};
