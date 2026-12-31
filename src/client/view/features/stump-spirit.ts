// Draws the old spirit on its stump. Its shape comes in a file of its own once someone goes there, and it only moves while it shows. The yellow leaves that lead there are ordinary things. What it does is decided in ui/features/stump-spirit.ts.
import * as THREE from 'three';
import type { Game } from '../../game';
import { moodOf, showSpirit, spiritIn } from '../../stump-spirit';
import { footingAt } from '../forest/soil';
import { LAMPLIGHT, type Lamp } from '../sky';
import { StumpSpirit } from '../stump-spirit';
import { yellowLeaves } from '../yellow-leaves';
import type { FeatureView, Near, Scene } from './scene';

/** How close someone is when its file is fetched, in tiles, how far it reaches with its shadow, and that it looks down the screen. */
const COMES = 60, REACH = 5, SIN = 0.6691, COS = 0.7431;
/** The candle on the lower shelf. */
const CANDLE = { x: -0.4, z: -1.1 } as const;

class StumpScene implements Scene {
  readonly group = new THREE.Group();
  readonly grounded = true;
  lamps: readonly Lamp[] = [];
  private readonly figure = new StumpSpirit();
  constructor(private readonly game: Game) { const { group } = this.figure; group.rotation.y = Math.atan2(SIN, COS); group.visible = false; this.group.add(group); showSpirit(game, group); }
  frame(now: number, _elapsedMs: number, near?: Near) {
    const { game, figure } = this, at = spiritIn(game), me = game.position, { mood, since } = moodOf(game);
    if (at && !figure.whole && Math.hypot(at.x - me.x, at.z - me.z) < COMES) void figure.load();
    const shows = figure.group.visible = at !== null && figure.whole && (near?.(at.x, at.z, REACH) ?? true);
    this.lamps = [];
    if (!at || !shows) return;
    const y = footingAt(game.land.map, at.x, at.z);
    figure.group.position.set(at.x, y, at.z);
    figure.frame(now, mood, performance.now() - since);
    this.lamps = [{ x: at.x + CANDLE.x * COS + CANDLE.z * SIN, y: 1.2, z: at.z + CANDLE.z * COS - CANDLE.x * SIN, wide: 3.6, color: LAMPLIGHT.gold }];
  }
}
export const stumpSpirit = { shapes: { stump_spirit: { look: () => null, draw: () => ({}) }, leaf_patch: { look: ({ shape }) => String(shape), draw: look => ({ solid: yellowLeaves(Number(look)) }) } }, live: game => new StumpScene(game) } satisfies FeatureView;
