// How much the picture shakes in a fight. A shake says "this was big", so small and constant ones only make it hard to see: with quick weapons your own blows alone moved it three times a second.
/** calm: false shakes as before. In the address: `&shake=before`. */
export const shaking = { calm: true };

/** What a boss does moves the picture in full from here on, and less and less below. */
const BIG = 0.3;
/** left: how much of the last shake is still going on. Null: that one was bigger, so it goes on and this one isn't seen. */
export function bossShake(strong: number, left: number): number | null {
  if (!shaking.calm) return strong;
  const much = strong * Math.min(1, strong / BIG);
  return much < left ? null : much;
}

/** Your own blows one after another: the first moves the picture in full, and each soon after it less, down to `least`. A blow that is much heavier than those before it stands out again. */
const OWN = { least: 0.4, step: 0.2, rests: 900, stands: 0.8 };
let row = 0, last = -1e9, usual = 0;
export function ownShake(tiles: number, now: number): number {
  if (!shaking.calm) return tiles;
  row = Math.max(0, row - (now - last) / OWN.rests); last = now;
  const part = Math.max(OWN.least, 1 - OWN.step * row), heavy = row > 0 && tiles > usual * 1.4;
  usual = row === 0 ? tiles : usual * 0.7 + tiles * 0.3; row = Math.min(4, row + 1);
  return tiles * (heavy ? Math.max(part, OWN.stands) : part);
}
