// The Shockwave: every few perfect blows in a row also hit all trees and rocks close by. Chopping and mining each say here what they do with it, so a blow at a rock fells trees too and the other way around.
// It hits only what someone's own tools can cut, sets off nothing itself, and leaves alone what stands where people live.
import type { Adventure } from '../adventure';
import { KNACK } from '../professions';
import { far } from '../numbers';
import type { Player } from '../world';
import { builtOn, HOME } from './rare-trees';

/** at: what the blow hit, which isn't hit again. isIn: whether something is close enough and may be hit. */
type Wave = (adventure: Adventure, player: Player, isIn: (spot: { x: number; z: number }) => boolean) => void;
export const WAVES: Wave[] = [];
export function shock(adventure: Adventure, player: Player, at: { x: number; z: number }) {
  const { reach } = KNACK.wave, homes = builtOn(adventure).filter(t => far(t, at) < HOME + reach);
  adventure.news('knacks', { wave: { by: player.id, x: at.x, z: at.z } });
  for (const wave of WAVES) wave(adventure, player, spot => { const away = far(spot, at); return away > 0.01 && away <= reach && homes.every(t => far(t, spot) > HOME) && adventure.land.reaches(player, spot); });
}
