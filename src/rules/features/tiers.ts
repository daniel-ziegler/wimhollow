// What the weapons of the second tier do on top of their blows. The last stab of the Silver Sword sends three feathers of light ahead, and the last blow of the Silver Hammer rings twice.
// The Silver Greatsword flies in hurl.ts, the Silver Bow's arrows are in bow.ts, the Silver Staff is in cloud-staff.ts, the Storm Staff in storm-staff.ts, and the Silver Spear's line and tip are in combat.ts. Their blows are in WEAPONS in combat.ts.
// In the code they have the names that they began with, because those are saved: moonsliver, frostfang, bellringer, ramhorn_bow, cloud_staff and edelweiss_spear. The Storm Staff came later.
import type { Adventure } from '../adventure';
import { round } from '../numbers';
import type { Player } from '../world';
import { buildOf, type Element } from './build';
import { clearClouds, stepClouds } from './cloud-staff';
import { enemiesNear, isDown, STRUCK, stun, SWUNG, WEAPONS, zap, type Foe } from './combat';
import type { Feature } from './feature';
import { clearStorm, stepStorm } from './storm-staff';
import type { Imp } from './imps';
import { tellTier } from './tier-news';

/** Distances in tiles, speeds in tiles for each second. fan: which way each goes, in radians. part: of the blow's damage, for everyone whom the blow itself didn't hit. wide: to each side. */
export const FEATHERS = { fan: [-0.24, 0, 0.24], from: 0.9, far: 5.5, wide: 0.4, speed: 15, part: 0.6 } as const;
/** It goes around the spot where the hammer came down. stuns: small enemies, for so many milliseconds. The echo comes `after` that many, and hits everyone there again with `echo` of the damage. */
export const TOLL = { far: 4.2, speed: 10, part: 0.5, stuns: 500, after: 420, echo: 0.3 } as const;

interface Wave { by: Player; x: number; z: number; /** Null for one that goes all around. */ dir: number | null; at: number; far: number; wide: number; speed: number; damage: number; hit: Set<Imp | Foe>; /** When it begins, and what is told then. */ starts?: { at: number; element: Element | null } }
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
  const { land } = adventure, { item, bigger, element } = piece, base = { by: player.id, element };
  if (item === 'moonsliver' && move === WEAPONS.moonsliver.moves.length - 1) {
    const { x, z } = player, most = FEATHERS.far * bigger, wide = FEATHERS.wide * bigger;
    const fars = FEATHERS.fan.map(turn => {
      const sin = Math.sin(dir + turn), cos = Math.cos(dir + turn);
      // Trunks and walls stop it.
      let far: number = FEATHERS.from;
      while (far < most && !land.stopsShot(x + sin * (far + 0.1), z + cos * (far + 0.1), 0.1)) far += 0.1;
      // One enemy is hit by one of them only, because they share whom they hit.
      wavesIn(adventure).push({ by: player, x, z, dir: dir + turn, at: FEATHERS.from, far, wide, speed: FEATHERS.speed, damage: round(damage * FEATHERS.part), hit });
      return round(far);
    });
    tellTier(adventure, { ...base, t: 'feathers', x: round(x), z: round(z), dir: round(dir), far: fars, wide: round(wide) });
  }
  if (item === 'bellringer' && move === WEAPONS.bellringer.moves.length - 1) {
    const { ahead } = WEAPONS.bellringer.moves[2], x = player.x + Math.sin(dir) * ahead, z = player.z + Math.cos(dir) * ahead, far = TOLL.far * bigger, ring = { by: player, x, z, dir: null, at: 0, far, wide: 0, speed: TOLL.speed };
    wavesIn(adventure).push({ ...ring, damage: round(damage * TOLL.part), hit }, { ...ring, damage: round(damage * TOLL.echo), hit: new Set(), starts: { at: adventure.now + TOLL.after, element } });
    tellTier(adventure, { ...base, t: 'toll', x: round(x), z: round(z), far: round(far), echo: false });
  }
});

export const tiers: Feature = {
  gear: true,
  left(adventure, player) { waves.set(adventure, wavesIn(adventure).filter(w => w.by !== player)); clearClouds(adventure, player); clearStorm(adventure, player); },
  step(adventure) {
    stepClouds(adventure);
    stepStorm(adventure);
    const all = wavesIn(adventure);
    for (const wave of [...all]) {
      const { by, x, z, dir, wide, damage, hit, starts } = wave;
      if (starts) {
        if (adventure.now < starts.at) continue;
        delete wave.starts;
        tellTier(adventure, { t: 'toll', by: by.id, element: starts.element, x: round(x), z: round(z), far: round(wave.far), echo: true });
      }
      const to = Math.min(wave.far, wave.at + wave.speed / 20);
      if (!isDown(adventure, by)) for (const who of enemiesNear(adventure, { x, z }, wave.far + 1)) {
        const dx = who.x - x, dz = who.z - z, body = 'radius' in who ? who.radius : 0.3;
        if (hit.has(who)) continue;
        if (dir === null) { if (Math.hypot(dx, dz) - body > to) continue; }
        else {
          const on = dx * Math.sin(dir) + dz * Math.cos(dir);
          if (on - body > to || on + body < FEATHERS.from || Math.abs(dx * Math.cos(dir) - dz * Math.sin(dir)) > wide + body) continue;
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
