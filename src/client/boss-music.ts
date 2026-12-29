// Which boss you are fighting, for the music: each has a song of its own, from its entrance until it is beaten, goes home or you are far away.
import { music, type BossSong } from './music';

interface Spot { readonly x: number; readonly z: number }
/** Its song begins this near, in tiles, and stays until you are further away than `leaves`, so that nobody who runs around in a fight loses it. It is opened before the fight, from `opens` on. */
const NEAR = { begins: 14, leaves: 24, opens: 30 };
let fight: { id: BossSong; at: Spot } | null = null;
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** Each time that a boss says how it is. `fights` is false while it waits at home and once it is beaten. */
export function bossIs(id: BossSong, fights: boolean, at: Spot, me: Spot) {
  const mine = fight?.id === id, away = far(at, me);
  if (fights && away < (mine ? NEAR.leaves : NEAR.begins)) fight = { id, at: { x: at.x, z: at.z } };
  else if (mine) fight = null;
  else if (!fights && away < NEAR.opens) music.expect(id);
}
/** It is gone, or you are in another world. */
export function bossGone(id?: BossSong) { if (!id || fight?.id === id) fight = null; }
/** The song of the fight that you are in. */
export const bossSong = (me: Spot): BossSong | null => (fight && far(fight.at, me) < NEAR.leaves ? fight.id : null);
