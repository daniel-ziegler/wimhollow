// Where the ground of the Mushroom Hollow ends at a step down in the land (drops.ts). The build asks this too (forest/land-maps.ts), so nothing here may need a browser.
import type { Wild } from '../../../rules/forest';

/** The same land for drawing, where the ground of the Mushroom Hollow ends at the rim above it. The rim is more even than the Hollow's edge, so patches of it would lie up on the meadow, cut off at the cliff. The steps of the camps are the exception: they stand in the middle of an area, which goes on above them. */
export function endingAtRims(wild: Wild): Wild {
  const { drops, hollow } = wild, AROUND = 7;
  if (!drops?.length || !hollow) return wild;
  /** For each tile near a rim, how far away the nearest piece of one is, and whether the tile lies above it. */
  const near = new Map<number, { far: number; above: boolean }>(), key = (x: number, z: number) => (Math.floor(z) + 500) * 4000 + Math.floor(x) + 500;
  for (const { rim, own } of drops) if (!own) for (let i = 1; i < rim.length; i++) {
    const [ax, az] = rim[i - 1]!, [bx, bz] = rim[i]!, dx = bx - ax, dz = bz - az, long = Math.hypot(dx, dz);
    if (!long) continue;
    for (let z = Math.floor(Math.min(az, bz) - AROUND) + 0.5; z < Math.max(az, bz) + AROUND; z++) for (let x = Math.floor(Math.min(ax, bx) - AROUND) + 0.5; x < Math.max(ax, bx) + AROUND; x++) {
      const on = ((x - ax) * dx + (z - az) * dz) / long ** 2, t = Math.min(1, Math.max(0, on)), off = ((x - ax) * dz - (z - az) * dx) / long;
      // Past either end of the rim nothing is above it. At a corner, the piece that it lies further off from says on which side it is.
      if ((on < 0 && i === 1) || (on > 1 && i === rim.length - 1)) continue;
      const far = Math.hypot(x - ax - t * dx, z - az - t * dz) - Math.abs(off) * 1e-3, known = near.get(key(x, z));
      if (far < AROUND && (!known || far < known.far)) near.set(key(x, z), { far, above: off < 0.5 });
    }
  }
  return { ...wild, hollow: (x, z) => { const much = hollow(x, z); return much > 0 && near.get(key(x, z))?.above ? 0 : much; } };
}
