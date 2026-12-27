// Where the head looks while the body fights: mostly ahead, at whoever they fight, however far the body turns under it.

/** How much of the body's turning, leaning and tipping the head goes along with. 1 is what it did before 27 December 2026, and 0 keeps it dead ahead. */
export const HEAD = { turns: 0.5 };
/** As far as a neck goes, in radians. In a whole turn of the body the head stays ahead until here, and then it whips around to the front again, as a dancer's does. */
const NECK = 1.15, WHIPS = 0.75;

/** How far the head turns against a body that has turned around by so much, in radians. */
export function spotting(spin: number): number {
  const s = spin - Math.round(spin / (2 * Math.PI)) * 2 * Math.PI, far = Math.abs(s), left = Math.min(1, (Math.PI - far) / WHIPS);
  return -Math.sign(s) * Math.min(far, NECK) * left * left * (3 - 2 * left) * Math.min(1, 2 * (1 - HEAD.turns));
}
/** So much is added to the head, which already turns by `own`, on a body that has turned by `body`. */
export const steadies = (body: number, own: number) => Math.max(-NECK, Math.min(NECK, own + (HEAD.turns - 1) * (body + own))) - own;
