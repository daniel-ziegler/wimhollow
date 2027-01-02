// How hard each enemy camp is, from 1 to 10, and which enemy is the strongest there. People see both on the board at a camp's horn before they go in, on the card for pointing at it, on the map and on the page for camps.
// The numbers are measured and the same scale for all camps: one group of four average players in the same gear goes through each of them, with the boards of level 5, 7 and 10 in turn
// (`SAME=1 PLAY=1 SKILL=average PEOPLE=4 AT=5 npm run balance:crowds`, docs/guide/league.md). Whoever changes how hard a camp is changes its number here, and nothing else.
import type { GameIsle } from '../../isles-land';
import { rankOf, type TierId } from '../kinds/ranks';

/** As many marks as there are on every board. */
export const MARKS = 10;
interface Hardness { /** From 1 to MARKS. */ readonly marks: number; /** The strongest enemy that a full group meets. */ readonly rank: number }
const of = (marks: number, tier: TierId, level = 1): Hardness => ({ marks, rank: rankOf(tier, level) });
export const HARDNESS: { readonly [I in GameIsle]: Hardness } = {
  supper: of(1, 'elite'), pier: of(1, 'elite'),
  ring: of(2, 'elite'), quiet: of(2, 'elite'), watch: of(2, 'master'),
  lair: of(3, 'master'),
  den: of(4, 'master'), harbour: of(4, 'master'), terraces: of(4, 'master'), flock: of(4, 'master'), pass: of(4, 'elite'), band: of(4, 'elite'),
  tower: of(5, 'elite'), lamps: of(5, 'champion'), drill: of(5, 'master'), quarry: of(5, 'master'),
  beds: of(6, 'elite'), shields: of(6, 'master'),
  well: of(7, 'master'), puffball: of(7, 'champion'), larder: of(7, 'elite'),
  court: of(8, 'master'), town: of(8, 'champion'), barracks: of(8, 'champion'),
  brothers: of(9, 'champion'), twins: of(9, 'champion'),
  frozen: of(10, 'champion', 5),
};
