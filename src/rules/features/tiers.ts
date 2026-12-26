// What the weapons of the second tier do on top of their blows. Moonsliver's third cut sends a crescent of moonlight ahead, and every second blow of the Bellringer tolls.
// The ice of Frostfang is in greatsword.ts, the Ramhorn Bow's arrows in bow.ts, the Cloud Staff's rain in cloud-staff.ts, and the Edelweiss Spear's line and tip in combat.ts. All of them are drafts to try out, and nobody can craft them yet. Their blows are in WEAPONS in combat.ts.
import type { Adventure } from '../adventure';
import { round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { clearClouds, stepClouds } from './cloud-staff';
import { enemiesNear, isDown, STRUCK, stun, SWUNG, WEAPONS, zap, type Foe } from './combat';
import type { Feature } from './feature';
import type { Imp } from './imps';
import { tellTier } from './tier-news';

/** Distances in tiles, speeds in tiles for each second. part: of the blow's damage, for everyone whom the blow itself didn't hit. wide: to each side. */
export const CRESCENT = { from: 0.9, far: 5, wide: 1.15, speed: 13, part: 0.5 } as const;
/** It goes around the spot where the hammer came down. stuns: small enemies, for so many milliseconds. */
export const TOLL = { far: 3.6, speed: 10, part: 0.5, stuns: 500 } as const;

interface Wave { by: Player; x: number; z: number; /** Null for one that goes all around. */ dir: number | null; at: number; far: number; wide: number; speed: number; damage: number; hit: Set<Imp | Foe> }
const waves = new WeakMap<Adventure, Wave[]>();
const wavesIn = (adventure: Adventure) => waves.get(adventure) ?? waves.set(adventure, []).get(adventure)!;

/** Whom this swing hit so far. What it sends out is for everyone else. */
const struck = new WeakMap<Player, Set<Imp | Foe>>();
STRUCK.push((adventure, { player, who, dir, tip }) => {
  if (tip) tellTier(adventure, { t: 'tip', by: player.id, x: round(who.x), z: round(who.z), dir: round(dir) });
  (struck.get(player) ?? struck.set(player, new Set()).get(player)!).add(who);
});
SWUNG.push((adventure, { player, dir, damage, move }) => {
  const hit = struck.get(player) ?? new Set();
  struck.delete(player);
  const piece = buildOf(adventure, player).slots.weapon;
  if (!piece) return;
  const { land } = adventure, { item, bigger, element } = piece, sin = Math.sin(dir), cos = Math.cos(dir), base = { by: player.id, element };
  if (item === 'moonsliver' && move === WEAPONS.moonsliver.moves.length - 1) {
    const { x, z } = player, most = CRESCENT.far * bigger, wide = CRESCENT.wide * bigger;
    // Trunks and walls stop it.
    let far: number = CRESCENT.from;
    while (far < most && !land.stopsShot(x + sin * (far + 0.1), z + cos * (far + 0.1), 0.1)) far += 0.1;
    wavesIn(adventure).push({ by: player, x, z, dir, at: CRESCENT.from, far, wide, speed: CRESCENT.speed, damage: round(damage * CRESCENT.part), hit });
    tellTier(adventure, { ...base, t: 'crescent', x: round(x), z: round(z), dir: round(dir), far: round(far), wide: round(wide) });
  }
  if (item === 'bellringer' && move === WEAPONS.bellringer.moves.length - 1) {
    const { ahead } = WEAPONS.bellringer, x = player.x + sin * ahead, z = player.z + cos * ahead, far = TOLL.far * bigger;
    wavesIn(adventure).push({ by: player, x, z, dir: null, at: 0, far, wide: 0, speed: TOLL.speed, damage: round(damage * TOLL.part), hit });
    tellTier(adventure, { ...base, t: 'toll', x: round(x), z: round(z), far: round(far) });
  }
});

export const tiers: Feature = {
  gear: true,
  left(adventure, player) { waves.set(adventure, wavesIn(adventure).filter(w => w.by !== player)); clearClouds(adventure, player); },
  step(adventure) {
    stepClouds(adventure);
    const all = wavesIn(adventure);
    for (const wave of [...all]) {
      const { by, x, z, dir, wide, damage, hit } = wave, to = Math.min(wave.far, wave.at + wave.speed / 20);
      if (!isDown(adventure, by)) for (const who of enemiesNear(adventure, { x, z }, wave.far + 1)) {
        const dx = who.x - x, dz = who.z - z, body = 'radius' in who ? who.radius : 0.3;
        if (hit.has(who)) continue;
        if (dir === null) { if (Math.hypot(dx, dz) - body > to) continue; }
        else {
          const on = dx * Math.sin(dir) + dz * Math.cos(dir);
          if (on - body > to || on + body < CRESCENT.from || Math.abs(dx * Math.cos(dir) - dz * Math.sin(dir)) > wide + body) continue;
        }
        hit.add(who);
        if (dir === null) stun(adventure, who, TOLL.stuns);
        zap(adventure, by, who, dir ?? Math.atan2(dx, dz), { damage, stagger: 6, push: 0, still: true });
      }
      wave.at = to;
      if (to >= wave.far) all.splice(all.indexOf(wave), 1);
    }
  },
};
